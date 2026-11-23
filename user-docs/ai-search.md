---
title: Search and AI answers
description: How the site search works: an index built with every page, the query running in your browser, and when an answer is generated.
---

Press `Ctrl+K` — or `Cmd+K` on macOS — anywhere on the site to open the search. The same box is
reached from the keyboard shortcut in the navbar and from the search field at the top of the
documentation.

## What is indexed

The build reads every page of the documentation and the main pages of the site and splits each one
into sections, one per heading.

- The index carries the text of each section, not the whole page.
- It is generated at build time: a new page is searchable after the next deploy.
- Nothing from your conversations, your files or the app is indexed.

## How a search runs

Typing starts with the catalog — titles, summaries and section names — and the ranking is refined as
soon as the index arrives.

1. Titles and summaries match immediately, even offline.
2. The index loads in the background, once per session.
3. Section vectors are compared with the query vector in your browser.
4. Both lists are merged, best result first.

## Asking a question

`Ctrl+Enter`, or the button in the footer of the search, turns the query into a question. The answer
appears as it is written, with numbered sources at the bottom.

The model reads the sections found by the search and writes at most a few sentences, in the language
of the page. Each sentence that uses a section ends with its number, like `[2]`, and the number is a
link to that section.

## What leaves your browser

Nothing while you search: the query never leaves the browser. When you ask for an answer, the
question and excerpts of the public documentation go to the model provider configured for this site.
The request carries no account and no cookie — the provider still sees the connection, as it would
for any request to a service on the internet.

## Limits

- Answers come only from the public documentation; the model is instructed not to invent.
- A question that the pages cannot answer returns suggested pages instead of an answer.
- The number of answers is limited per person and per window, to keep the feature free.
- When no provider is configured, the answer button does not appear at all.

## When the answer is wrong

The cited page is the source of truth. The answer is a shortcut to the right section, not a
replacement for it — the documentation is versioned with the site and is what the app follows.

Next: [Troubleshooting](/docs/troubleshooting).
