"use client";

import { Reveal } from "@/components/Motion";
import { Empty, SectionTitle } from "@/components/ui";
import { ScorePanel } from "@/components/ScorePanel";
import { useVigil } from "@/lib/store";
import { WakeStatus } from "@/components/WakeStatus";

const pc = (n: number) => `${(n * 100).toFixed(1)}%`;

export default function ModelPage() {
  const { metrics, loading } = useVigil();
  const ready = metrics && "f1" in metrics ? metrics : null;

  return (
    <div className="flex flex-col gap-8 pt-4">
      <div>
        <SectionTitle sub="How well the failure model does on months it never saw during training.">Model accuracy</SectionTitle>
        {loading && !metrics ? (
          <div className="flex flex-col gap-4">
            <WakeStatus className="self-start" />
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[104px] rounded-2xl" />
              ))}
            </div>
          </div>
        ) : !ready ? (
          <Empty title="Model metrics appear when the trained model is merged">
            Until then the dashboard shows sample scores. You can still paste sensor rows below to try the scoring flow.
          </Empty>
        ) : (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-muted">
              Label: {ready.label}. Split: {ready.split} (time-based holdout — later dates only). Risk at {pc(ready.threshold_red)} and above, watch at {pc(ready.threshold_yellow)}.
            </p>
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {(
                [
                  ["Precision", ready.precision, "Of machines flagged, how many failed"],
                  ["Recall", ready.recall, "Of failures, how many were caught"],
                  ["F1", ready.f1, "Balance of precision and recall"],
                  ["ROC-AUC", ready.roc_auc, "Ranking quality, 1.0 is perfect"],
                ] as const
              ).map(([k, v, note], i) => (
                <Reveal key={k} delay={i * 70} className="h-full">
                <div className="card card-hover h-full !py-4">
                  <div className="text-sm text-muted">{k}</div>
                  <div className="font-mono text-[34px] font-medium leading-tight tracking-tight">{v.toFixed(2)}</div>
                  <div className="text-xs text-muted">{note}</div>
                </div>
                </Reveal>
              ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Reveal><section className="card h-full" aria-labelledby="cm">
                <h2 id="cm" className="mb-3 text-lg font-semibold tracking-tight">
                  Confusion matrix
                </h2>
                <table className="w-full border-separate border-spacing-1.5 text-center text-sm">
                  <caption className="sr-only">Rows are the real outcome, columns are the prediction</caption>
                  <thead>
                    <tr>
                      <td />
                      <th scope="col" className="font-medium text-muted">
                        Predicted OK
                      </th>
                      <th scope="col" className="font-medium text-muted">
                        Predicted failure
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ready.confusion_matrix.map((row, i) => (
                      <tr key={i}>
                        <th scope="row" className="pr-2 text-right font-medium text-muted">
                          {i === 0 ? "No failure" : "Failed"}
                        </th>
                        {row.map((v, j) => {
                          const good = i === j;
                          return (
                            <td key={j} className={good ? "rounded-xl bg-emerald-50 py-4 font-mono text-lg text-ok-ink" : "rounded-xl bg-red-50 py-4 font-mono text-lg text-risk-ink"}>
                              {v.toLocaleString()}
                              <div className="font-sans text-[11px]">{good ? "correct" : "wrong"}</div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section></Reveal>

              <Reveal delay={70}><section className="card h-full" aria-labelledby="pcomp">
                <h2 id="pcomp" className="mb-3 text-lg font-semibold tracking-tight">
                  By component
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-muted">
                        <th className="py-2 font-medium">Part</th>
                        <th className="py-2 text-right font-medium">Precision</th>
                        <th className="py-2 text-right font-medium">Recall</th>
                        <th className="py-2 text-right font-medium">F1</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono">
                      {Object.entries(ready.per_component).map(([c, v]) => (
                        <tr key={c} className="border-b border-line last:border-0">
                          <th scope="row" className="py-2 text-left font-medium">
                            {c}
                          </th>
                          <td className="py-2 text-right">{v.precision.toFixed(2)}</td>
                          <td className="py-2 text-right">{v.recall.toFixed(2)}</td>
                          <td className="py-2 text-right">{v.f1.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section></Reveal>
            </div>
          </div>
        )}
      </div>
      <Reveal>
        <ScorePanel />
      </Reveal>
    </div>
  );
}
