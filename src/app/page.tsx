import { revalidatePath } from "next/cache";
import clsx from "clsx";
import { runAgent } from "@/lib/agent";
import { getRunLogs } from "@/lib/storage";
import { buildLinkedInPost } from "@/lib/linkedin";
import { getAgentConfig } from "@/lib/config";

async function triggerDraft() {
  "use server";
  await runAgent({ previewOnly: true });
  revalidatePath("/");
}

async function triggerPost() {
  "use server";
  await runAgent({ forcePost: true });
  revalidatePath("/");
}

export default async function Home() {
  const logs = await getRunLogs(10);
  const latest = logs[0];
  const config = getAgentConfig();

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-12 md:py-16">
        <header className="flex flex-col gap-2">
          <p className="text-sm uppercase tracking-[0.3em] text-sky-400">
            LinkedIn Tech News Agent
          </p>
          <h1 className="text-3xl font-semibold md:text-4xl">
            Automated insights for your professional network
          </h1>
          <p className="max-w-2xl text-slate-300">
            This agent scans trusted technology outlets every six hours,
            rewrites the most relevant stories for LinkedIn, and can auto-post
            to your profile with proper attribution and compliance.
          </p>
        </header>

        <section className="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-lg font-medium">Automation Controls</p>
              <p className="text-sm text-slate-300">
                Autopost is{" "}
                <span className="font-semibold text-white">
                  {config.autopost && !config.dryRun ? "enabled" : "disabled"}
                </span>
                . Dry-run mode is{" "}
                <span className="font-semibold text-white">
                  {config.dryRun ? "enabled" : "disabled"}
                </span>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <form action={triggerDraft}>
                <button
                  type="submit"
                  className="rounded-full border border-slate-200/40 px-5 py-2 text-sm font-medium text-white transition hover:border-sky-400 hover:bg-slate-900/70"
                >
                  Generate Draft Now
                </button>
              </form>
              <form action={triggerPost}>
                <button
                  type="submit"
                  className="rounded-full bg-sky-500 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  Post Immediately
                </button>
              </form>
            </div>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-[1.6fr_1fr]">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <h2 className="text-xl font-semibold text-white">Latest Draft</h2>
            {latest?.draftedPost ? (
              <div className="space-y-4">
                <article className="space-y-3 rounded-xl border border-white/5 bg-slate-900/50 p-5">
                  <h3 className="text-2xl font-semibold text-sky-400">
                    {latest.draftedPost.headline}
                  </h3>
                  {latest.draftedPost.paragraphs.map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line text-slate-200">
                      {paragraph}
                    </p>
                  ))}
                  <p className="font-medium text-white">
                    {latest.draftedPost.insight}
                  </p>
                  <p className="text-slate-200">{latest.draftedPost.cta}</p>
                  <p className="text-sm text-slate-400">
                    {latest.draftedPost.hashtags
                      .map((tag) =>
                        tag.startsWith("#") ? tag : `#${tag.replace(/\s+/g, "")}`,
                      )
                      .join(" ")}
                  </p>
                  <p className="text-sm text-slate-400">
                    {latest.draftedPost.sourceLine}
                  </p>
                  <p className="text-xs text-slate-500">
                    {latest.draftedPost.disclaimer}
                  </p>
                </article>
                <div>
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                    Publish Preview
                  </h4>
                  <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950/80 p-4 text-xs text-slate-200">
                    {latest.renderedPost ??
                      buildLinkedInPost(latest.draftedPost)}
                  </pre>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
                No draft available yet. Trigger the agent to generate one.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <h2 className="text-xl font-semibold text-white">Agent Status</h2>
            <dl className="space-y-3 text-sm text-slate-300">
              <div className="flex justify-between">
                <dt>Timezone</dt>
                <dd className="font-medium text-white">{config.timezone}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Maximum story age</dt>
                <dd className="font-medium text-white">
                  {config.maxStoryAgeHours} hours
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Minimum relevance score</dt>
                <dd className="font-medium text-white">
                  {config.minStoryScore.toFixed(1)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>OpenAI model</dt>
                <dd className="font-medium text-white">{config.openAImodel}</dd>
              </div>
            </dl>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                Recent Stories
              </h3>
              <ul className="mt-2 space-y-2 text-xs text-slate-300">
                {latest?.stories?.length ? (
                  latest.stories.map((story) => (
                    <li
                      key={story.id}
                      className="rounded border border-white/5 bg-slate-900/50 p-3"
                    >
                      <p className="font-medium text-white">{story.title}</p>
                      <p className="text-slate-400">{story.source.name}</p>
                      <a
                        className="text-sky-400 hover:text-sky-300"
                        href={story.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Read source ↗
                      </a>
                    </li>
                  ))
                ) : (
                  <li className="rounded border border-dashed border-white/10 p-3 text-center">
                    No stories recorded for the latest run.
                  </li>
                )}
              </ul>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <h2 className="text-xl font-semibold text-white">Run History</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-300">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Details</th>
                  <th className="px-3 py-2">Stories</th>
                  <th className="px-3 py-2">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logs.map((log) => (
                  <tr key={log.runId}>
                    <td className="px-3 py-3 text-slate-200">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={clsx(
                          "rounded-full px-3 py-1 text-xs font-semibold capitalize",
                          log.status === "posted"
                            ? "bg-emerald-400/20 text-emerald-300"
                            : log.status === "drafted"
                              ? "bg-sky-400/20 text-sky-300"
                              : log.status === "skipped"
                                ? "bg-amber-400/20 text-amber-200"
                                : "bg-rose-500/20 text-rose-200",
                        )}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-300">
                      {log.message}
                    </td>
                    <td className="px-3 py-3 text-slate-300">
                      {log.stories.length}
                    </td>
                    <td className="px-3 py-3 text-slate-300">
                      {log.tookMs.toFixed(0)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
