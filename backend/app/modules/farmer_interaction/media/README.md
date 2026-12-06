# Evidence media processing

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Process uploaded images and videos into usable investigation evidence.

## What will be built here

- File validation, media metadata and image-quality checks.
- FFmpeg/OpenCV frame extraction and duplicate-frame reduction.
- Relative viewpoint labels, source-video references and capture-time provenance.

## First implementation step

Support photograph uploads first, then extract representative frames from a clearly labelled sample video.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
