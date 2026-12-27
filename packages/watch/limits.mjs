// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2026 Vatsal Shah
// Shared limits and allow-lists for Edge AI Watch. Feed bytes are hostile input.

export const ALLOW_HOSTS=Object.freeze(['github.com']);
export const FETCH_HOSTS=Object.freeze(['github.com','api.github.com']);
export const KINDS=Object.freeze(['runtime','format','model','device']);
export const MAX_FEED_BYTES=1_500_000;
export const MAX_JSON_BYTES=2_000_000;
export const MAX_ENTRIES_PER_SOURCE=5;
export const MAX_FEED_ENTRIES=10;
export const MAX_WATCH_ENTRIES=40;
export const MAX_TEXT=200;
export const MAX_VERSION=80;
export const MAX_TAG=120;
export const MAX_URL=300;
export const MAX_ID=200;
export const MAX_READINESS_PAGES=30;
export const THIN_WORDS=250;
export const STALE_DAYS=60;
export const SITE='https://shahvatsalofficial.github.io/edgesutra-ai/';
export const FEED_URL=SITE+'feed.xml';
export const WHATS_NEW_URL=SITE+'whats-new/';
export const REPO='https://github.com/shahvatsalofficial/edgesutra-ai';
export const WATCH_BRANCH='edge-watch/update';
export const WATCH_PR_TITLE='chore(watch): update Edge AI Watch data';
export const ISSUE_TITLE='Edge AI Watch: scheduled feed read failed';
export const ISSUE_LABEL='edge-watch';
export const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
export const VERSION_RE=/^[A-Za-z0-9][A-Za-z0-9._+\-\/]{0,79}$/;
export const ID_RE=/^[a-z0-9][a-z0-9._:-]{0,199}$/;
export const SOURCE_ID_RE=/^[a-z0-9][a-z0-9-]{0,39}$/;
export const TAG_RE=/^[A-Za-z0-9][A-Za-z0-9._+\-\/]{0,119}$/;
export const REPO_RE=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
