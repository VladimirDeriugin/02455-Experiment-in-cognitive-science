"""Command line entry point.

    python -m pipeline.cli meme_without_caption/            # batched, cheap preset
    python -m pipeline.cli meme.jpg --live                  # one image, live
    python -m pipeline.cli images/ --preset paper --live    # faithful to the walkthrough
"""

from __future__ import annotations

import argparse
import sys
from dataclasses import replace
from pathlib import Path

import anthropic

from .batch import run_batch_pipeline
from .client import IMAGE_SUFFIXES, PipelineError
from .config import PRESETS, PipelineConfig
from .runner import PipelineResult, run_pipeline


def _load_dotenv() -> None:
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    load_dotenv()


def _collect_images(target: Path) -> list[Path]:
    if target.is_file():
        return [target]
    if not target.is_dir():
        raise PipelineError(f"no such file or directory: {target}")
    images = sorted(
        p for p in target.iterdir()
        if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES
    )
    if not images:
        raise PipelineError(
            f"no images in {target} (looked for {', '.join(IMAGE_SUFFIXES)})"
        )
    return images


def _build_config(args: argparse.Namespace) -> PipelineConfig:
    config = PRESETS[args.preset]()
    config = replace(
        config,
        n_narratives=args.narratives if args.narratives else config.n_narratives,
        n_captions_per_strategy=(
            args.captions if args.captions else config.n_captions_per_strategy
        ),
        n_final=args.final,
        shuffle_seed=args.seed,
    )
    if args.model:
        config = config.with_model(args.model)
    if args.effort:
        config = config.with_effort(args.effort)
    if args.max_tokens:
        config = config.with_max_tokens(args.max_tokens)
    return config


def _write(result: PipelineResult, destination: Path) -> None:
    destination.write_text(result.model_dump_json(indent=2), encoding="utf-8")


def _report(result: PipelineResult, top: int) -> None:
    print(f"  final {len(result.final)}:")
    for i, text in enumerate(result.final, start=1):
        print(f"    {i}. {text}")
    extra = [e for e in result.ranked[:top] if e.text not in result.final]
    if extra:
        print("  also ranked:")
        for entry in extra:
            flag = " " if entry.keep else "x"
            print(f"   {flag} {entry.rank:>2}. [{entry.source[:3]}] {entry.text}")
    for issue in result.issues:
        print(f"  ! {issue}")
    total = result.usage["total"]
    tier = result.usage["tier"]
    print(f"  tokens ({tier}): {total['input_tokens']} in, {total['output_tokens']} out")


def _run_batched(args, config, images, client) -> int:
    pending = [
        img for img in images
        if args.overwrite or not (args.out / f"{img.stem}.json").exists()
    ]
    skipped = len(images) - len(pending)
    if skipped:
        print(f"skipping {skipped} image(s) that already have results")
    if not pending:
        print("nothing to do")
        return 0

    print(f"batching {len(pending)} image(s) through 6 stages at 50% token cost")
    results, failures = run_batch_pipeline(
        pending, client=client, config=config,
        poll_seconds=args.poll, on_event=lambda m: print(f"  {m}", flush=True),
    )

    for image, result in results.items():
        destination = args.out / f"{image.stem}.json"
        _write(result, destination)
        print(f"\n{image.name} -> {destination}")
        _report(result, args.top)

    for image, reason in failures.items():
        print(f"\n{image.name} failed: {reason}", file=sys.stderr)

    return 1 if failures else 0


def _run_live(args, config, images, client) -> int:
    failures = 0
    for index, image in enumerate(images, start=1):
        destination = args.out / f"{image.stem}.json"
        if destination.exists() and not args.overwrite:
            print(f"[{index}/{len(images)}] {image.name} - already done, skipping")
            continue

        print(f"[{index}/{len(images)}] {image.name}")
        try:
            result = run_pipeline(
                image, client=client, config=config,
                on_stage=lambda stage: print(f"  - {stage}", flush=True),
            )
        except PipelineError as exc:
            print(f"  failed: {exc}", file=sys.stderr)
            failures += 1
            continue

        _write(result, destination)
        _report(result, args.top)
        print(f"  written to {destination}\n")

    if failures:
        print(f"{failures} of {len(images)} image(s) failed", file=sys.stderr)
        return 1
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="pipeline",
        description="Generate and rank Gen Z meme captions for an image.",
    )
    parser.add_argument("target", type=Path, help="an image file or a directory of images")
    parser.add_argument("--out", type=Path, default=Path("runs"),
                        help="directory for the per-image JSON results (default: runs)")
    parser.add_argument("--preset", choices=sorted(PRESETS), default="cheap",
                        help="'cheap' (default, ~1/3 the cost) or 'paper' (faithful)")
    parser.add_argument("--live", action="store_true",
                        help="run synchronously instead of through the Batch API; "
                             "results appear immediately but cost twice as much")
    parser.add_argument("--final", type=int, default=5,
                        help="how many captions to select per image (default: 5)")
    parser.add_argument("--model", help="override the model for every stage")
    parser.add_argument("--effort", choices=["low", "medium", "high", "xhigh", "max"],
                        help="override the effort level for every stage")
    parser.add_argument("--max-tokens", type=int, dest="max_tokens",
                        help="override max_tokens for every stage")
    parser.add_argument("--captions", type=int,
                        help="candidate captions per strategy (preset default)")
    parser.add_argument("--narratives", type=int,
                        help="narratives to extrapolate (preset default)")
    parser.add_argument("--seed", type=int, default=0,
                        help="seed for the shuffle that anonymises captions before ranking")
    parser.add_argument("--top", type=int, default=10,
                        help="how many ranked captions to print (default: 10)")
    parser.add_argument("--poll", type=int, default=15,
                        help="seconds between batch status checks (default: 15)")
    parser.add_argument("--overwrite", action="store_true",
                        help="re-run images that already have a result file")
    args = parser.parse_args(argv)

    _load_dotenv()

    try:
        images = _collect_images(args.target)
    except PipelineError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    config = _build_config(args)
    args.out.mkdir(parents=True, exist_ok=True)
    client = anthropic.Anthropic()

    try:
        if args.live:
            return _run_live(args, config, images, client)
        return _run_batched(args, config, images, client)
    except PipelineError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
