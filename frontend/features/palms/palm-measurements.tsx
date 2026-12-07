"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, LoaderCircle, RefreshCw } from "lucide-react";
import {
  calculateFarmPreview,
  getFarmAnalysis,
  type FarmAnalysis,
  type Palm,
} from "@/lib/api/client";
import { ScreeningFinding } from "@/features/screening/screening-ui";
import type { ScreeningState } from "@/features/screening/use-screening";

const names: Record<string, string> = {
  ndvi: "Vegetation index",
  ndre: "Red-edge index",
  gndvi: "Green vegetation index",
  savi: "Soil-adjusted index",
};
const date = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const position = (value: number) =>
  Math.min(100, Math.max(0, (value + 1) * 50));

type Props = {
  palm: Palm;
  view: "overview" | "record" | "method";
  tabsId: string;
  palmCount: number;
  onMethod: () => void;
  screening: ScreeningState;
  onLocate: () => void;
};

export function PalmMeasurements({
  palm,
  view,
  tabsId,
  palmCount,
  onMethod,
  screening,
  onLocate,
}: Props) {
  const [data, setData] = useState<FarmAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [activeIndex, setActiveIndex] = useState("ndvi");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getFarmAnalysis(palm.farm_id, controller.signal)
      .then(setData)
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [
    palm.farm_id,
    palm.latitude,
    palm.longitude,
    palm.crown_radius_m,
    reload,
  ]);

  const result = data?.palms?.find((item) => item.palm_id === palm.palm_id);
  const source = data?.acquisition;
  const isRgb = source?.source_kind === "rgb_proxy";
  const stale =
    result &&
    (result.stale ||
      result.observation.geometry.longitude !== palm.longitude ||
      result.observation.geometry.latitude !== palm.latitude ||
      result.observation.geometry.radius_m !== palm.crown_radius_m);
  const quality = result?.observation.quality;
  const metric = result?.calculation.indices.find(
    (index) => index.name === activeIndex,
  );
  const stats = !stale ? metric?.statistics : null;
  const sourceLabel = isRgb
    ? "RGB imagery"
    : source?.is_synthetic
      ? "Synthetic data"
      : "Multispectral";

  async function calculate() {
    setRunning(true);
    setError("");
    try {
      setData(await calculateFarmPreview(palm.farm_id));
      screening.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Analysis unavailable. Please retry.",
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div
      className="inspector-measurements"
      hidden={view === "record"}
      aria-busy={running || loading}
    >
      <section
        hidden={view !== "overview"}
        role="tabpanel"
        id={`${tabsId}-overview-panel`}
        aria-labelledby={`${tabsId}-overview`}
        tabIndex={0}
      >
        {screening.loading ? (
          <p className="inspector-loading">Loading screening…</p>
        ) : (
          <ScreeningFinding
            result={screening.byPalm[palm.palm_id]}
            data={screening.data}
            onRun={screening.run}
            running={screening.running}
            onLocate={onLocate}
          />
        )}
        {screening.error && (
          <p className="screening-error" role="alert">
            {screening.error}
          </p>
        )}
        <div className="inspector-section-label">
          IMAGE MEASUREMENTS <span>{source ? sourceLabel : "RGB imagery"}</span>
        </div>
        {loading ? (
          <div className="inspector-loading" role="status">
            <LoaderCircle size={18} className="spin" /> Loading measurements
          </div>
        ) : result && source ? (
          <>
            {stale ? (
              <div className="inspector-message" role="status">
                <strong>The crown has changed.</strong>
                <p>Recalculate to measure its new position and size.</p>
              </div>
            ) : (
              <div className="spectral-console">
                <div className="spectral-caption">
                  <span>{names[activeIndex]}</span>
                  <span>MEDIAN</span>
                </div>
                <div className="spectral-reading" key={activeIndex}>
                  <strong>{stats ? stats.median.toFixed(3) : "—"}</strong>
                  <span>{activeIndex.toUpperCase()}</span>
                </div>
                {stats ? (
                  <div className="spectral-range">
                    <div
                      className="spectral-track"
                      role="img"
                      aria-label={`${activeIndex.toUpperCase()} pixel range ${stats.minimum.toFixed(3)} to ${stats.maximum.toFixed(3)}, median ${stats.median.toFixed(3)}, on a scale from minus one to one`}
                    >
                      <i className="spectral-zero" />
                      <span
                        className="spectral-extent"
                        style={{
                          left: `${position(stats.minimum)}%`,
                          width: `${Math.max(0.5, position(stats.maximum) - position(stats.minimum))}%`,
                        }}
                      />
                      <span
                        className="spectral-point"
                        style={{ left: `${position(stats.median)}%` }}
                      />
                    </div>
                    <div className="spectral-axis">
                      <span>−1</span>
                      <span>Pixel range</span>
                      <span>+1</span>
                    </div>
                  </div>
                ) : (
                  <p className="spectral-unavailable">
                    {metric?.unavailable_reason ||
                      "No usable values for this crown."}
                  </p>
                )}
                <div
                  className="spectral-selector"
                  role="group"
                  aria-label="Choose index to inspect"
                >
                  {result.calculation.indices.map((index) => (
                    <button
                      key={index.name}
                      aria-label={`Inspect ${index.name.toUpperCase()}`}
                      aria-pressed={activeIndex === index.name}
                      onClick={() => setActiveIndex(index.name)}
                    >
                      <span>{index.name.toUpperCase()}</span>
                      <strong>
                        {index.statistics
                          ? index.statistics.median.toFixed(3)
                          : "—"}
                      </strong>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quality && !stale && (
              <div className="inspector-sampling">
                <div>
                  <strong>
                    {quality.valid_pixel_count.toLocaleString()}
                    <span>px</span>
                  </strong>
                  <span>Usable pixels</span>
                </div>
                <div>
                  <strong>
                    {Math.round(quality.valid_fraction * 100)}
                    <span>%</span>
                  </strong>
                  <span>Crown coverage</span>
                </div>
                <button onClick={onMethod} aria-label="View calculation method">
                  <ArrowUpRight size={18} />
                </button>
              </div>
            )}
            {!!quality?.reasons?.length && !stale && (
              <p className="inspector-notice">{quality.reasons.join(". ")}.</p>
            )}
            <div className="inspector-provenance">
              <span className="inspector-saved">
                <Check size={12} /> Saved locally
              </span>
              <span>{data?.processed_at && date(data.processed_at)}</span>
            </div>
          </>
        ) : (
          !error && (
            <div className="inspector-empty">
              <span>01 — FIRST ANALYSIS</span>
              <h3>
                A closer look
                <br />
                at this palm.
              </h3>
              <p>
                Calculate measurements from the imagery inside your saved crown.
              </p>
            </div>
          )
        )}
      </section>

      <section
        hidden={view !== "method"}
        role="tabpanel"
        id={`${tabsId}-method-panel`}
        aria-labelledby={`${tabsId}-method`}
        className="inspector-method"
        tabIndex={0}
      >
        <div className="inspector-section-label">
          CALCULATION METHOD <span>{source ? sourceLabel : "RGB imagery"}</span>
        </div>
        {loading ? (
          <p className="inspector-loading" role="status">
            Loading source details…
          </p>
        ) : result && source ? (
          <>
            <h3>
              From pixels
              <br />
              <em>to measurements.</em>
            </h3>
            <p className="method-intro">
              Each index is calculated per usable crown pixel. The overview
              shows the median; the line shows the minimum and maximum.
            </p>
            {stale && (
              <p className="inspector-notice">
                The stored measurements belong to an earlier crown. Recalculate
                to update them.
              </p>
            )}
            {isRgb && (
              <div className="method-mapping">
                <h4>Channel substitutions</h4>
                <dl>
                  <div>
                    <dt>NIR</dt>
                    <dd>Red</dd>
                  </div>
                  <div>
                    <dt>Red</dt>
                    <dd>Blue</dd>
                  </div>
                  <div>
                    <dt>Green</dt>
                    <dd>Green</dd>
                  </div>
                  <div>
                    <dt>Red edge</dt>
                    <dd>Average of red + green</dd>
                  </div>
                </dl>
                <p>
                  RGB channels are normalized by 255. These estimates describe
                  image colors, not measured infrared or palm health.
                </p>
              </div>
            )}
            <div className="method-formulas">
              {result.calculation.indices.map((index) => (
                <details key={index.name}>
                  <summary>
                    {index.name.toUpperCase()}
                    <span>
                      {index.statistics && !stale
                        ? index.statistics.median.toFixed(3)
                        : "—"}
                    </span>
                  </summary>
                  <p>{index.formula}</p>
                  {index.statistics && !stale ? (
                    <p>
                      Mean {index.statistics.mean.toFixed(3)} · SD{" "}
                      {index.statistics.std.toFixed(3)} ·{" "}
                      {index.statistics.count} pixels
                    </p>
                  ) : (
                    <p>
                      {stale
                        ? "Crown changed; recalculate first."
                        : index.unavailable_reason}
                    </p>
                  )}
                  {index.name === "savi" && (
                    <p>
                      Soil adjustment L = {result.calculation.soil_adjustment_l}
                    </p>
                  )}
                </details>
              ))}
            </div>
            <div className="method-source">
              <h4>Image source</h4>
              <p>{source.provider}</p>
              <dl className="inspector-facts">
                <div>
                  <dt>Acquired</dt>
                  <dd>
                    {source.acquired_at
                      ? date(source.acquired_at)
                      : "Date not supplied"}
                  </dd>
                </div>
                <div>
                  <dt>Native resolution</dt>
                  <dd>
                    {source.native_resolution_m
                      ? `${source.native_resolution_m} m`
                      : "Not supplied"}
                  </dd>
                </div>
                {quality?.pixel_size_m && (
                  <div>
                    <dt>Display pixel</dt>
                    <dd>
                      {quality.pixel_size_m[0].toFixed(2)} ×{" "}
                      {quality.pixel_size_m[1].toFixed(2)} m
                    </dd>
                  </div>
                )}
              </dl>
              <p>{source.sensor}</p>
              {!isRgb && <p>{source.calibration_reference}</p>}
              <code>{source.acquisition_id}</code>
            </div>
            {!!quality?.warnings?.length && (
              <details className="method-quality">
                <summary>
                  Quality notes <span>{quality.warnings.length}</span>
                </summary>
                {quality.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </details>
            )}
          </>
        ) : (
          <p className="inspector-notice">
            Run the first calculation to see its source and method.
          </p>
        )}
      </section>

      {error && (
        <div className="inspector-message is-error" role="alert">
          <p>{error}</p>
          <button onClick={() => setReload((value) => value + 1)}>
            Reload saved results <RefreshCw size={12} />
          </button>
        </div>
      )}
      <div className="inspector-analysis-action">
        <button
          onClick={calculate}
          disabled={loading || running}
          aria-label={
            result
              ? "Recalculate measurements for all palms"
              : "Calculate measurements for all palms"
          }
        >
          {running ? (
            <LoaderCircle className="spin" size={15} />
          ) : (
            <RefreshCw size={15} />
          )}
          {running
            ? "Calculating…"
            : result
              ? "Recalculate"
              : "Calculate measurements"}
        </button>
        <span role="status">
          {running ? "Sampling imagery" : `All ${palmCount} palms`}
        </span>
      </div>
    </div>
  );
}
