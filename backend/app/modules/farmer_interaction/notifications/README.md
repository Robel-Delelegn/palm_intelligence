# Notification creation and delivery

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Turn investigation requests and follow-ups into farmer-visible alerts.

## What will be built here

- In-app notification creation, unread/read state and action links.
- Idempotent delivery handling and a provider boundary for optional later push notifications.
- No required SMS, email or WhatsApp integration in the MVP.

## First implementation step

Create one in-app alert for an evidence request and verify that retrying the event does not duplicate it.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
