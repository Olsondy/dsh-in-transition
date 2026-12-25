/*! Icons from Lucide (lucide-react 1.96.0).

ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

Icons derived from Feather are Copyright (c) 2013-present Cole Bemis, under
the MIT License (same terms as the DeepSeek notice in this file). */
import { BriefcaseBusiness, Check, ChevronDown, ChevronLeft, ExternalLink, Inbox, Info, LoaderCircle, NotebookText, Package, Plus, RefreshCw, Send, SlidersHorizontal, Square, SquareCheckBig, X, Zap } from 'lucide-react';

/** Every page draws from this set, so one concept keeps one icon. */
export const ICONS = {
  bag: Package, today: SquareCheckBig, jobs: BriefcaseBusiness, inbox: Inbox, interview: NotebookText, tasks: Zap, settings: SlidersHorizontal,
  chevron: ChevronDown, back: ChevronLeft, check: Check, close: X, plus: Plus, refresh: RefreshCw, external: ExternalLink, info: Info,
  send: Send, stop: Square, running: LoaderCircle,
};
