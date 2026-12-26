var __module = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name2 in all)
      __defProp(target, name2, { get: all[name2], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/module.ts
  var module_exports = {};
  __export(module_exports, {
    catalog: () => catalog,
    identify: () => identify,
    invoke: () => invoke,
    refresh: () => refresh
  });

  // node_modules/haku-sdk/lib/chunk-M73TU4LD.js
  var sandboxUnavailableModules = [
    "assert",
    "async_hooks",
    "buffer",
    "child_process",
    "cluster",
    "crypto",
    "dgram",
    "diagnostics_channel",
    "dns",
    "domain",
    "events",
    "fs",
    "fs/promises",
    "http",
    "http2",
    "https",
    "inspector",
    "module",
    "net",
    "os",
    "path",
    "perf_hooks",
    "process",
    "querystring",
    "readline",
    "repl",
    "stream",
    "string_decoder",
    "sys",
    "timers",
    "tls",
    "trace_events",
    "tty",
    "url",
    "util",
    "v8",
    "vm",
    "wasi",
    "worker_threads",
    "zlib"
  ];
  var builtins = new RegExp(`^(node:.*|${sandboxUnavailableModules.map((name2) => name2.replace("/", "\\/")).join("|")})(\\/.*)?$`);
  function defineRuntimeModule(module) {
    return module;
  }

  // node_modules/haku-sdk/lib/extension.js
  function defineCapability(definition) {
    return definition;
  }

  // src/capabilities.ts
  var count = { type: "number" };
  var words = (maxLength) => ({ type: "string", maxLength });
  var maybe = (maxLength) => ({ type: "string", maxLength, nullable: true });
  var picture = { type: "string", maxLength: 200, format: "picture", nullable: true };
  var object = (properties) => ({ type: "object", required: Object.keys(properties), properties });
  var list = (maxItems, properties) => ({ type: "array", maxItems, items: object(properties) });
  var byId = { args: object({ id: words(24) }) };
  var most = { pending: 24, way: 20, recent: 8, problems: 20, trending: 20, people: 4 };
  var states = ["waiting", "approved", "downloading", "partial", "ready", "declined", "failed"];
  var state = { type: "string", maxLength: 12, enum: [...states] };
  var pending = defineCapability({
    name: "satorusaka.seerr.pending.v1",
    report: object({
      count,
      people: words(160),
      items: list(most.pending, { id: words(24), title: words(120), detail: words(64), person: words(64), at: words(32), poster: picture })
    }),
    actions: { approve: byId, decline: byId }
  });
  var way = defineCapability({
    name: "satorusaka.seerr.way.v1",
    report: object({
      count,
      title: words(120),
      state,
      note: words(48),
      percent: count,
      still: picture,
      items: list(most.way, { title: words(120), detail: words(64), person: words(64), state, note: words(48), percent: count, poster: picture })
    }),
    actions: {}
  });
  var recent = defineCapability({
    name: "satorusaka.seerr.recent.v1",
    report: object({
      count,
      title: words(120),
      person: words(64),
      at: maybe(32),
      still: picture,
      items: list(most.recent, { title: words(120), state, note: words(24), poster: picture })
    }),
    actions: {}
  });
  var stats = defineCapability({
    name: "satorusaka.seerr.stats.v1",
    report: object({
      pending: count,
      way: count,
      ready: count,
      declined: count,
      movies: count,
      shows: count,
      moviesShare: count,
      month: words(8),
      people: list(most.people, { name: words(64), count, share: count })
    }),
    actions: {}
  });
  var problems = defineCapability({
    name: "satorusaka.seerr.problems.v1",
    report: object({
      count,
      title: words(120),
      detail: words(120),
      items: list(most.problems, { id: words(24), title: words(120), detail: words(96), at: words(32), kind: { type: "string", maxLength: 12, enum: ["video", "audio", "subtitles", "other"] } })
    }),
    actions: { fixed: byId }
  });
  var popular = { id: words(24), title: words(120), detail: words(64), poster: picture, state: { ...state, nullable: true }, note: words(32) };
  var trending = defineCapability({
    name: "satorusaka.seerr.trending.v1",
    report: object({ count, offer: list(1, popular), items: list(most.trending, popular) }),
    actions: { request: byId }
  });

  // src/module.ts
  var answer = { pending: 1, approved: 2, declined: 3, failed: 4, completed: 5 };
  var media = { unknown: 1, pending: 2, processing: 3, partial: 4, available: 5, blocked: 6, deleted: 7 };
  var issueKinds = { 1: "video", 2: "audio", 3: "subtitles", 4: "other" };
  var issueWords = { video: "Video", audio: "Audio", subtitles: "Subtitles", other: "Other" };
  var second = 1e3;
  var minute = 60 * second;
  var hour = 60 * minute;
  var day = 24 * hour;
  var fresh = { requests: 10 * second, person: 5 * minute, issues: minute, list: 5 * minute, trending: 15 * minute };
  var serverKey = "server";
  var personKey = (id) => `user:${id}`;
  var server = (ctx) => (ctx.settings.address.includes("://") ? ctx.settings.address : `http://${ctx.settings.address}`).replace(/\/+$/, "");
  async function get(ctx, path, read = JSON.parse) {
    const response = await ctx.fetch(`${server(ctx)}/api/v1${path}`, { headers: { "x-api-key": ctx.secret("apiKey") } });
    if (response.status === 401 || response.status === 403) throw ctx.keyRejected("Seerr doesn\u2019t know this key.");
    const location = response.headers.location;
    if (response.status >= 300 && response.status < 400 && location) {
      throw new Error(`This address forwards to another. Use ${new URL(location, server(ctx)).origin} instead.`);
    }
    let found;
    try {
      found = response.ok ? read(await response.text()) : void 0;
    } catch {
    }
    if (found !== void 0) return found;
    if (response.ok || response.status === 404) throw new Error("There\u2019s no Seerr at this address.");
    throw new Error(`Seerr answered ${response.status}.`);
  }
  var post = (ctx, path, body, as) => ctx.fetch(`${server(ctx)}/api/v1${path}`, {
    method: "POST",
    headers: { "x-api-key": ctx.secret("apiKey"), "content-type": "application/json", ...as ? { "x-api-user": as } : {} },
    body: JSON.stringify(body ?? {})
  });
  function remembered(ms, read) {
    const kept2 = /* @__PURE__ */ new Map();
    return {
      get(ctx, key = "") {
        const known = kept2.get(key);
        if (known && ctx.now() - known.at < ms) return known.value;
        const entry = { at: ctx.now(), value: read(ctx, key) };
        kept2.set(key, entry);
        entry.value.catch(() => {
          if (kept2.get(key) === entry) kept2.delete(key);
        });
        return entry.value;
      },
      forget: () => kept2.clear()
    };
  }
  var patience = 4 * second;
  var within = (work) => Promise.race([work, new Promise((done) => setTimeout(() => done(void 0), patience))]);
  var page = (ctx, query) => get(ctx, `/request?sort=added&${query}`);
  var newest = 100;
  var requests = remembered(fresh.requests, async (ctx) => {
    const [counts, latest, failed] = await Promise.all([get(ctx, "/request/count"), page(ctx, `take=${newest}`), page(ctx, `take=${most.way}&filter=failed`)]);
    const all = latest.pageInfo.results <= newest;
    const waiting = latest.results.filter(({ status }) => status === answer.pending);
    const moving = latest.results.filter(isMoving);
    const [pending2, processing] = await Promise.all([
      all || waiting.length >= Math.min(counts.pending, most.pending) ? waiting : page(ctx, `take=${most.pending}&filter=pending`).then(({ results }) => results),
      all || moving.length >= counts.processing ? moving : page(ctx, "take=50&filter=processing").then(({ results }) => results)
    ]);
    return { counts, latest: latest.results, all, pending: pending2, processing, failed: failed.results, failedCount: failed.pageInfo.results };
  });
  var older = remembered(fresh.person, async (ctx, id) => (await page(ctx, `take=${most.recent}&requestedBy=${id}`)).results);
  var issues = remembered(fresh.issues, (ctx) => get(ctx, `/issue?take=${most.problems}&filter=open&sort=added`));
  var list2 = remembered(fresh.list, async (ctx) => {
    const [{ applicationTitle }, users] = await Promise.all([
      get(ctx, "/settings/public"),
      get(ctx, "/user?take=50&sort=requests&sortDirection=desc")
    ]);
    return { name: cut(applicationTitle || "Seerr", 120), people: users.results };
  });
  var trends = remembered(fresh.trending, async (ctx) => (await get(ctx, "/discover/trending?page=1")).results.filter(({ mediaType, mediaInfo }) => (mediaType === "movie" || mediaType === "tv") && mediaInfo?.status !== media.blocked).slice(0, most.trending));
  async function popularNow(ctx) {
    try {
      const found = await within(trends.get(ctx));
      if (!found) trends.forget();
      return found;
    } catch (error) {
      ctx.log("warn", `No trending titles: ${error.message}`);
      return void 0;
    }
  }
  var statusOf = ({ is4k, media: media2 }) => is4k ? media2.status4k : media2.status;
  var downloadsOf = ({ is4k, media: media2 }) => (is4k ? media2.downloadStatus4k : media2.downloadStatus) ?? [];
  var isMoving = (request) => request.status === answer.approved && statusOf(request) !== media.available && statusOf(request) !== media.deleted;
  var cut = (words2, length) => (words2.length > length ? `${words2.slice(0, length - 1).trimEnd()}\u2026` : words2).replace(/[\p{Cc}\p{Cs}]/gu, " ");
  var nameOf = (person) => cut(person?.displayName || "Someone", 64);
  var image = (path, width) => path && /^\/[\w.-]+$/.test(path) ? `https://image.tmdb.org/t/p/${width}${path}` : null;
  var poster = (path) => image(path, "w342");
  var still = (path) => image(path, "w780");
  var yearOf = (date) => /^\d{4}/.exec(date ?? "")?.[0] ?? "";
  var listed = (...words2) => words2.filter(Boolean).join(" \xB7 ");
  var titles;
  var titleKey = ({ mediaType, tmdbId }) => `${mediaType}:${tmdbId}`;
  var kept = 400;
  var lookups = 24;
  var misses = /* @__PURE__ */ new Map();
  var waits = (key, now) => {
    const miss = misses.get(key);
    return miss ? now - miss.at < Math.min(30, 2 ** (miss.times - 2)) * minute : false;
  };
  var hurries = 0;
  function detailsOf(text) {
    const end = text.indexOf(',"credits":{');
    if (end > 0) try {
      return JSON.parse(`${text.slice(0, end)}}`);
    } catch {
    }
    return JSON.parse(text);
  }
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dayOf(date, now) {
    const [year, month, of] = date.split("-").map(Number);
    return `${of} ${months[month - 1]}${year === new Date(now).getUTCFullYear() || Date.parse(date) - now < 180 * day ? "" : ` ${year}`}`;
  }
  function outOf(kind, found) {
    const date = (value) => /^\d{4}-\d{2}-\d{2}/.exec(value ?? "")?.[0];
    if (kind === "tv") {
      const first = date(found.firstAirDate);
      return first ? { words: "Starts", date: first } : null;
    }
    const dates = (type) => (found.releases?.results ?? []).flatMap(({ release_dates }) => release_dates).filter((release) => release.type === type).map(({ release_date }) => date(release_date)).filter((found2) => found2 !== void 0).sort();
    const digital = dates(4)[0];
    if (digital) return { words: "Out digitally", date: digital };
    const cinemas = dates(3)[0] ?? date(found.releaseDate);
    return cinemas ? { words: "In cinemas", date: cinemas } : null;
  }
  async function name(ctx, wanted) {
    titles ??= await ctx.store.get("titles") ?? {};
    const known = titles;
    const stale = (key) => {
      const title = known[key];
      return !title || ctx.now() - title.at > (title.out && Date.parse(title.out.date) > ctx.now() ? day : 14 * day);
    };
    const lacking = [...new Map(wanted.map((media2) => [titleKey(media2), media2])).entries()].filter(([key]) => stale(key) && !waits(key, ctx.now()));
    const missing = lacking.slice(0, lookups);
    if (!missing.length) return;
    const named = [], waiting = [...missing];
    let answered = 0, over = false;
    const look = async () => {
      for (let next = waiting.shift(); next && !over; next = waiting.shift()) {
        const [key, { mediaType, tmdbId }] = next;
        try {
          const details = await get(ctx, `/${mediaType}/${tmdbId}`, detailsOf);
          named.push([key, {
            name: cut(details.title || details.name || "Untitled", 120),
            year: yearOf(details.releaseDate ?? details.firstAirDate),
            poster: details.posterPath ?? null,
            backdrop: details.backdropPath ?? null,
            out: outOf(mediaType, details),
            at: ctx.now()
          }]);
          misses.delete(key);
        } catch (error) {
          if (over) return;
          misses.set(key, { at: ctx.now(), times: (misses.get(key)?.times ?? 0) + 1 });
          ctx.log("warn", `No title for ${mediaType} ${tmdbId}: ${error.message}`);
        }
        answered++;
      }
    };
    await within(Promise.all([look(), look(), look()]));
    over = true;
    if (answered === lacking.length) hurries = 0;
    else if (hurries++ < 6) await ctx.resources.reload();
    if (!named.length) return;
    const all = Object.entries({ ...titles, ...Object.fromEntries(named) });
    titles = Object.fromEntries(all.sort(([, a], [, b]) => b.at - a.at).slice(0, kept));
    await ctx.store.set("titles", titles);
  }
  var titleOf = (media2) => titles?.[titleKey(media2)] ?? { name: misses.has(titleKey(media2)) ? "Unknown title" : "Loading\u2026", year: "", poster: null, backdrop: null, out: null, at: 0 };
  function seasonsOf(numbers) {
    const sorted = numbers.filter((number) => number > 0).sort((a, b) => a - b);
    if (!sorted.length) return numbers.length ? "Specials" : "Show";
    return sorted.length === 1 ? `Season ${sorted[0]}` : sorted.length === 2 ? `Seasons ${sorted[0]} and ${sorted[1]}` : `${sorted.length} seasons`;
  }
  var detailOf = (request) => listed(
    request.type === "movie" ? "Movie" : seasonsOf((request.seasons ?? []).map(({ seasonNumber }) => seasonNumber)),
    request.type === "movie" ? titleOf(request.media).year : "",
    request.is4k ? "4K" : ""
  );
  function minutesOf(time) {
    const [, days, hours, minutes] = /^(?:(\d+)\.)?(\d+):(\d+):\d+/.exec(time ?? "") ?? [];
    return hours === void 0 ? 0 : Number(days ?? 0) * 1440 + Number(hours) * 60 + Number(minutes);
  }
  function leftOf(minutes) {
    if (minutes < 60) return `${Math.max(1, minutes)} min left`;
    if (minutes >= 2880) return `${Math.round(minutes / 1440)} days left`;
    return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""} left`;
  }
  function progressOf(request, now) {
    const at = (state2, note, short = note, percent = 0) => ({ state: state2, note, short, percent });
    if (request.status === answer.pending) return at("waiting", "Waiting");
    if (request.status === answer.declined) return at("declined", "Declined");
    if (request.status === answer.failed) return at("failed", `Couldn\u2019t send to ${request.type === "movie" ? "Radarr" : "Sonarr"}`, "Failed");
    if (request.status === answer.completed || statusOf(request) === media.available) return statusOf(request) === media.deleted ? at("approved", "Removed") : at("ready", "Ready");
    const downloads = downloadsOf(request).filter(({ size }) => (size ?? 0) > 0);
    if (downloads.length) {
      const [size, left] = [downloads.reduce((sum, { size: size2 }) => sum + size2, 0), downloads.reduce((sum, { sizeLeft }) => sum + (sizeLeft ?? 0), 0)];
      const percent = Math.min(100, Math.max(0, Math.floor((size - left) / size * 100)));
      const every = (status) => downloads.every((download) => download.status?.toLowerCase() === status);
      const minutes = Math.max(...downloads.map(({ timeLeft }) => minutesOf(timeLeft)));
      const rest = percent === 100 ? "Importing" : every("paused") ? "Paused" : downloads.some(({ timeLeft }) => timeLeft) ? leftOf(minutes) : every("queued") ? "Queued" : "";
      return at("downloading", percent === 100 ? rest : listed(`${percent}%`, rest), percent === 100 ? rest : `${percent}%`, percent);
    }
    const seasons = request.seasons ?? [], ready = seasons.filter(({ status }) => status === answer.completed).length;
    if (ready) return at("partial", `${ready} of ${seasons.length} seasons ready`, "Part ready", Math.round(ready / seasons.length * 100));
    if (statusOf(request) === media.partial) return at("partial", "Part ready");
    const { out } = titleOf(request.media);
    return at("approved", out && Date.parse(out.date) > now ? `${out.words} ${dayOf(out.date, now)}` : "Approved", "Approved");
  }
  function pendingReport({ counts, pending: pending2 }) {
    const items = pending2.slice(0, most.pending).map((request) => {
      const title = titleOf(request.media);
      return { id: String(request.id), title: title.name, detail: detailOf(request), person: nameOf(request.requestedBy), at: request.createdAt, poster: poster(title.poster) };
    });
    return { count: Math.max(counts.pending, items.length), people: cut([...new Set(items.map(({ person }) => person))].join(", "), 160), items };
  }
  var places = ["downloading", "failed", "partial", "approved"];
  var isBy = (person) => (request) => person === void 0 || request.requestedBy?.id === person;
  function wayReport({ counts, processing, failed, failedCount }, now, person) {
    const mine = [...processing, ...failed].filter(isBy(person));
    const items = mine.map((request) => ({ request, ...progressOf(request, now) })).sort((a, b) => places.indexOf(a.state) - places.indexOf(b.state) || b.percent - a.percent || b.request.id - a.request.id).map(({ request, state: state2, note, percent }) => ({ title: titleOf(request.media).name, detail: detailOf(request), person: nameOf(request.requestedBy), state: state2, note, percent, poster: poster(titleOf(request.media).poster), still: still(titleOf(request.media).backdrop) }));
    const [first] = items;
    return {
      count: person === void 0 ? Math.max(counts.processing + failedCount, items.length) : items.length,
      title: first?.title ?? "",
      state: first?.state ?? "approved",
      note: first?.note ?? "",
      percent: first?.percent ?? 0,
      still: first?.still ?? null,
      items: items.slice(0, most.way).map(({ still: _, ...item }) => item)
    };
  }
  function recentReport(latest, now) {
    const [first] = latest;
    return {
      count: latest.length,
      title: first ? titleOf(first.media).name : "",
      person: first ? nameOf(first.requestedBy) : "",
      at: first?.createdAt ?? null,
      still: first ? still(titleOf(first.media).backdrop) : null,
      items: latest.slice(0, most.recent).map((request) => {
        const { state: state2, short } = progressOf(request, now);
        return { title: titleOf(request.media).name, state: state2, note: short, poster: poster(titleOf(request.media).poster) };
      })
    };
  }
  function statsReport({ counts, latest, failedCount }, people, now) {
    const month = latest.filter(({ createdAt }) => createdAt.slice(0, 7) === new Date(now).toISOString().slice(0, 7)).length;
    const top = people.filter(({ requestCount }) => requestCount).slice(0, most.people), high = top[0]?.requestCount ?? 1;
    return {
      // What Seerr calls available leaves out the requests it has closed as completed.
      pending: counts.pending,
      way: counts.processing + failedCount,
      ready: counts.available + counts.completed,
      declined: counts.declined,
      movies: counts.movie,
      shows: counts.tv,
      moviesShare: counts.total ? counts.movie / counts.total * 100 : 0,
      month: `+${month}${month === newest ? "+" : ""}`,
      people: top.map((person) => ({ name: nameOf(person), count: person.requestCount, share: person.requestCount / high * 100 }))
    };
  }
  function problemsReport({ pageInfo, results }) {
    const items = results.map((issue) => {
      const kind = issueKinds[issue.issueType] ?? "other";
      const where = issue.problemSeason ? `S${issue.problemSeason}${issue.problemEpisode ? ` E${issue.problemEpisode}` : ""}` : "";
      return { id: String(issue.id), title: titleOf(issue.media).name, detail: listed(issueWords[kind], where, nameOf(issue.createdBy)), at: issue.createdAt, kind };
    });
    return { count: Math.max(pageInfo.results, items.length), title: items[0]?.title ?? "", detail: items[0]?.detail ?? "", items };
  }
  var refused = /* @__PURE__ */ new Map();
  function trendingReport(ctx, found, { latest, processing }, person) {
    const items = found.map((trend) => {
      const kind = trend.mediaType, id = `${kind}:${trend.id}`;
      const asked = [...latest, ...processing].find((request) => titleKey(request.media) === id && request.status !== answer.declined);
      const status = asked ? statusOf(asked) : trend.mediaInfo?.status;
      const refusal = refused.get(`${person} ${id}`);
      const [state2, note] = status === media.available ? ["ready", "Ready"] : status === media.partial ? ["partial", "Part ready"] : asked ? asked.status === answer.pending ? ["waiting", "Waiting"] : asked.status === answer.failed ? ["failed", "Failed"] : ["approved", "On the way"] : status === media.processing ? ["approved", "On the way"] : status === media.pending ? ["waiting", "Waiting"] : refusal && ctx.now() - refusal.at < 5 * minute ? ["failed", refusal.words] : [null, ""];
      return { id, title: cut(trend.title || trend.name || "Untitled", 120), detail: listed(kind === "movie" ? "Movie" : "Show", yearOf(trend.releaseDate ?? trend.firstAirDate)), poster: poster(trend.posterPath), state: state2, note };
    });
    const first = items.find(({ state: state2 }) => !state2) ?? items[0];
    return { count: items.length, offer: first ? [first] : [], items };
  }
  var told = "";
  var signature = ({ name: name2, people }) => JSON.stringify([name2, people.map((person) => [person.id, nameOf(person)]).sort(([a], [b]) => Number(a) - Number(b))]);
  var sensors = [
    { key: "pending", label: "Requests to approve", icon: "approval", count: ({ counts }) => counts.pending },
    { key: "way", label: "Requests on the way", icon: "downloading", count: ({ counts, failedCount }) => counts.processing + failedCount }
  ];
  var { identify, catalog, refresh, invoke } = defineRuntimeModule({
    async identify(ctx) {
      const { version, commitTag } = await (await ctx.fetch(`${server(ctx)}/api/v1/status`)).json();
      return version && commitTag ? `Seerr ${version}` : null;
    },
    async catalog(ctx) {
      list2.forget();
      const [from] = await Promise.all([list2.get(ctx), requests.get(ctx)]);
      told = signature(from);
      return [
        { key: serverKey, label: from.name, icon: "approval", order: 0, default: true, capabilities: [pending.name, way.name, recent.name, stats.name, problems.name] },
        ...sensors.map(({ key, label, icon }) => ({ key, label, icon, order: 1, partOf: serverKey, capabilities: ["sensor.number.v1"] })),
        { key: "problems", label: "Reported problems", icon: "report", order: 1, partOf: serverKey, capabilities: ["sensor.number.v1"] },
        ...from.people.map((person) => ({ key: personKey(person.id), label: nameOf(person), icon: "person", order: 2, partOf: serverKey, capabilities: [way.name, recent.name, trending.name] }))
      ];
    },
    async refresh(ctx, keys) {
      const now = ctx.now();
      const asked = keys.filter((key) => key.startsWith("user:")).map((key) => key.slice("user:".length));
      const [from, found] = await Promise.all([list2.get(ctx), requests.get(ctx)]);
      if (signature(from) !== told) await ctx.resources.reload();
      const people = from.people.filter(({ id }) => asked.includes(String(id)));
      const [reported, popular2, latest] = await Promise.all([
        keys.includes(serverKey) || keys.includes("problems") ? issues.get(ctx) : void 0,
        // Seerr asks The Movie Database, which is no reason to lose everything else.
        people.length ? popularNow(ctx) : void 0,
        Promise.all(people.map(async ({ id, requestCount = 0 }) => {
          const own = found.latest.filter(isBy(id));
          return found.all || own.length >= Math.min(most.recent, requestCount) ? own : older.get(ctx, String(id));
        }))
      ]);
      await name(ctx, [
        ...keys.includes(serverKey) ? [...found.pending.slice(0, 6), ...found.processing, ...found.failed, ...found.latest.slice(0, most.recent), ...found.pending] : [],
        ...latest.flatMap((own) => own.slice(0, most.recent)),
        ...found.processing.filter(({ requestedBy }) => asked.includes(String(requestedBy?.id))),
        ...reported?.results ?? []
      ].map(({ media: media2 }) => media2));
      return keys.flatMap((key) => {
        if (key === serverKey) return [
          { key, capability: pending.name, value: pendingReport(found) },
          { key, capability: way.name, value: wayReport(found, now) },
          { key, capability: recent.name, value: recentReport(found.latest, now) },
          { key, capability: stats.name, value: statsReport(found, from.people, now) },
          { key, capability: problems.name, value: problemsReport(reported) }
        ];
        if (key === "problems") return [{ key, capability: "sensor.number.v1", value: { value: reported.pageInfo.results, digits: 0 } }];
        const sensor = sensors.find((sensor2) => sensor2.key === key);
        if (sensor) return [{ key, capability: "sensor.number.v1", value: { value: sensor.count(found), digits: 0 } }];
        const index = people.findIndex(({ id }) => personKey(id) === key), person = people[index];
        return [
          { key, capability: way.name, value: person ? wayReport(found, now, person.id) : null },
          { key, capability: recent.name, value: person ? recentReport(latest[index], now) : null },
          { key, capability: trending.name, value: person && popular2 ? trendingReport(ctx, popular2, found, String(person.id)) : null }
        ];
      });
    },
    async invoke(ctx, { key, capability, action, args }) {
      const id = String(args.id ?? "");
      const read = async (response2) => {
        requests.forget();
        older.forget();
        issues.forget();
        await ctx.resources.reload();
        return response2.ok ? "accepted" : "declined";
      };
      const words2 = async (response2) => (await response2.json().catch(() => void 0))?.message ?? "";
      const explain = (status, message) => ctx.log("warn", /csrf/i.test(message) ? "Turn off CSRF protection in Seerr\u2019s network settings to use the buttons." : `Seerr answered ${status}: ${message || "no reason given"}`);
      if (key === serverKey && /^\d+$/.test(id)) {
        const path = capability === pending.name && (action === "approve" || action === "decline") ? `/request/${id}/${action}` : capability === problems.name && action === "fixed" ? `/issue/${id}/resolved` : void 0;
        if (!path) return "declined";
        const response2 = await post(ctx, path);
        if (!response2.ok) explain(response2.status, await words2(response2));
        return read(response2);
      }
      const [, person] = /^user:(\d+)$/.exec(key) ?? [], [, kind, number] = /^(movie|tv):(\d+)$/.exec(id) ?? [];
      if (capability !== trending.name || action !== "request" || !person || !kind) return "declined";
      const response = await post(ctx, "/request", { mediaType: kind, mediaId: Number(number), ...kind === "tv" ? { seasons: "all" } : {} }, person);
      if (response.status !== 201) {
        const message = await words2(response);
        explain(response.status, message);
        refused.set(`${person} ${id}`, { words: /quota/i.test(message) ? "Limit reached" : response.status === 403 ? "Not allowed" : "Didn\u2019t work", at: ctx.now() });
      }
      await read(response);
      return response.status === 201 ? "accepted" : "declined";
    }
  });
  return __toCommonJS(module_exports);
})();
