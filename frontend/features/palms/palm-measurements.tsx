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
import { activeLocale, useRecordText, useT } from "@/lib/i18n/language";

const names: Record<string, string> = {
  ndvi: "Vegetation index",
  ndre: "Red-edge index",
  gndvi: "Green vegetation index",
  savi: "Soil-adjusted index",
};
const date = (value: string) =>
  new Date(value).toLocaleString(activeLocale(), {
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
  const t = useT();
  const tr = useRecordText();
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
    screening.measurementVersion,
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
    ? t("RGB estimates")
    : source?.is_synthetic
      ? t("Synthetic data")
      : t("Multispectral");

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
          : t("Analysis unavailable. Please retry."),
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
          <p className="inspector-loading">{t("Loading screening…")}</p>
        ) : (
          <ScreeningFinding
            result={screening.byPalm[palm.palm_id]}
            data={screening.data}
            onRun={screening.run}
            running={screening.running || running}
            onLocate={onLocate}
          />
        )}
        {screening.error && (
          <p className="screening-error" role="alert">
            {tr(screening.error)}
          </p>
        )}
        <div className="inspector-section-label">
          {t("IMAGE MEASUREMENTS")}{" "}
          <span>{source ? sourceLabel : t("Satellite imagery")}</span>
        </div>
        {loading ? (
          <div className="inspector-loading" role="status">
            <LoaderCircle size={18} className="spin" />{" "}
            {t("Loading measurements")}
          </div>
        ) : result && source ? (
          <>
            {stale ? (
              <div className="inspector-message" role="status">
                <strong>{t("The crown has changed.")}</strong>
                <p>{t("Recalculate to measure its new position and size.")}</p>
              </div>
            ) : (
              <div className="spectral-console">
                <div className="spectral-caption">
                  <span>
                    {names[activeIndex] ? t(names[activeIndex]) : null}
                  </span>
                  <span>{t("MEDIAN")}</span>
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
                      aria-label={t(
                        "{index} pixel range {min} to {max}, median {median}, on a scale from minus one to one",
                        {
                          index: activeIndex.toUpperCase(),
                          min: stats.minimum.toFixed(3),
                          max: stats.maximum.toFixed(3),
                          median: stats.median.toFixed(3),
                        },
                      )}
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
                      <span>{t("Pixel range")}</span>
                      <span>+1</span>
                    </div>
                  </div>
                ) : (
                  <p className="spectral-unavailable">
                    {tr(metric?.unavailable_reason) ||
                      t("No usable values for this crown.")}
                  </p>
                )}
                <div
                  className="spectral-selector"
                  role="group"
                  aria-label={t("Choose index to inspect")}
                >
                  {result.calculation.indices.map((index) => (
                    <button
                      key={index.name}
                      aria-label={t("Inspect {index}", {
                        index: index.name.toUpperCase(),
                      })}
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
                    <span>{t("px")}</span>
                  </strong>
                  <span>{t("Usable pixels")}</span>
                </div>
                <div>
                  <strong>
                    {Math.round(quality.valid_fraction * 100)}
                    <span>%</span>
                  </strong>
                  <span>{t("Crown coverage")}</span>
                </div>
                <button
                  onClick={onMethod}
                  aria-label={t("View calculation method")}
                >
                  <ArrowUpRight size={18} />
                </button>
              </div>
            )}
            {!!quality?.reasons?.length && !stale && (
              <p className="inspector-notice">
                {quality.reasons.map((reason) => tr(reason)).join(". ")}.
              </p>
            )}
            <div className="inspector-provenance">
              <span className="inspector-saved">
                <Check size={12} /> {t("Saved locally")}
              </span>
              <span>{data?.processed_at && date(data.processed_at)}</span>
            </div>
          </>
        ) : (
          !error && (
            <div className="inspector-empty">
              <p>
                {screening.running
                  ? t("Sampling imagery")
                  : t(
                      "Run screening to measure the image inside each palm crown.",
                    )}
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
          {t("CALCULATION METHOD")}{" "}
          <span>{source ? sourceLabel : t("Satellite imagery")}</span>
        </div>
        {loading ? (
          <p className="inspector-loading" role="status">
            {t("Loading source details…")}
          </p>
        ) : result && source ? (
          <>
            <h3>
              {t("From pixels")}
              <br />
              <em>{t("to measurements.")}</em>
            </h3>
            <p className="method-intro">
              {t(
                "Each index is calculated per usable crown pixel. The overview shows the median; the line shows the minimum and maximum.",
              )}
            </p>
            {stale && (
              <p className="inspector-notice">
                {t(
                  "The stored measurements belong to an earlier crown. Recalculate to update them.",
                )}
              </p>
            )}
            {isRgb && (
              <div className="method-mapping">
                <h4>{t("Channel substitutions")}</h4>
                <dl>
                  <div>
                    <dt>{t("NIR")}</dt>
                    <dd>{t("Red")}</dd>
                  </div>
                  <div>
                    <dt>{t("Red")}</dt>
                    <dd>{t("Blue")}</dd>
                  </div>
                  <div>
                    <dt>{t("Green")}</dt>
                    <dd>{t("Green")}</dd>
                  </div>
                  <div>
                    <dt>{t("Red edge")}</dt>
                    <dd>{t("Average of red + green")}</dd>
                  </div>
                </dl>
                <p>
                  {t(
                    "RGB channels are normalized by 255. These estimates describe image colors, not measured infrared or palm health.",
                  )}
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
                      {t("Mean")} {index.statistics.mean.toFixed(3)} {t("· SD")}{" "}
                      {index.statistics.std.toFixed(3)} ·{" "}
                      {index.statistics.count} {t("pixels")}
                    </p>
                  ) : (
                    <p>
                      {stale
                        ? t("Crown changed; recalculate first.")
                        : tr(index.unavailable_reason)}
                    </p>
                  )}
                  {index.name === "savi" && (
                    <p>
                      {t("Soil adjustment L =")}{" "}
                      {result.calculation.soil_adjustment_l}
                    </p>
                  )}
                </details>
              ))}
            </div>
            <div className="method-source">
              <h4>{t("Image source")}</h4>
              <p>{source.provider}</p>
              <dl className="inspector-facts">
                <div>
                  <dt>{t("Acquired")}</dt>
                  <dd>
                    {source.acquired_at
                      ? date(source.acquired_at)
                      : t("Date not supplied")}
                  </dd>
                </div>
                <div>
                  <dt>{t("Native resolution")}</dt>
                  <dd>
                    {source.native_resolution_m
                      ? `${source.native_resolution_m} m`
                      : t("Not supplied")}
                  </dd>
                </div>
                {quality?.pixel_size_m && (
                  <div>
                    <dt>{t("Display pixel")}</dt>
                    <dd>
                      {quality.pixel_size_m[0].toFixed(2)} ×{" "}
                      {quality.pixel_size_m[1].toFixed(2)} m
                    </dd>
                  </div>
                )}
              </dl>
              <p>{tr(source.sensor)}</p>
              {!isRgb && <p>{tr(source.calibration_reference)}</p>}
              <code>{source.acquisition_id}</code>
            </div>
            {!!quality?.warnings?.length && (
              <details className="method-quality">
                <summary>
                  {t("Quality notes")} <span>{quality.warnings.length}</span>
                </summary>
                {quality.warnings.map((warning) => (
                  <p key={tr(warning)}>{tr(warning)}</p>
                ))}
              </details>
            )}
          </>
        ) : (
          <p className="inspector-notice">
            {t("Run the first calculation to see its source and method.")}
          </p>
        )}
      </section>

      {error && (
        <div className="inspector-message is-error" role="alert">
          <p>{tr(error)}</p>
          <button onClick={() => setReload((value) => value + 1)}>
            {t("Reload saved results")} <RefreshCw size={12} />
          </button>
        </div>
      )}
      <div className="inspector-analysis-action">
        <button
          onClick={calculate}
          disabled={loading || running || screening.running}
          aria-label={
            result
              ? t("Recalculate measurements for all palms")
              : t("Calculate measurements for all palms")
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
              ? t("Recalculate")
              : t("Calculate measurements")}
        </button>
        <span role="status">
          {running
            ? t("Sampling imagery")
            : t("All {count} palms", { count: palmCount })}
        </span>
      </div>
    </div>
  );
}
