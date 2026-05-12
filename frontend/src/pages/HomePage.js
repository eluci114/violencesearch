import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";

const API_BASE = "http://localhost:80";

function HomePage() {
  const navigate = useNavigate();

  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchHomeData();
  }, []);

  const fetchJson = async (url) => {
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(`요청 실패: ${res.status}`);
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const text = await res.text();
      console.error("JSON 아님:", text.slice(0, 300));
      throw new Error("서버 응답이 JSON 형식이 아닙니다.");
    }

    return res.json();
  };

  const fetchHomeData = async () => {
    try {
      setLoading(true);
      setStatsLoading(true);
      setError("");

      const videoData = await fetchJson(
        `${API_BASE}/api/videos/?ordering=-uploaded_at`
      );

      const videoList = Array.isArray(videoData)
        ? videoData
        : Array.isArray(videoData.results)
        ? videoData.results
        : [];

      setVideos(videoList);
    } catch (err) {
      console.error(err);
      setError(err.message || "홈 데이터를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
      setStatsLoading(false);
    }
  };

  const stats = useMemo(() => {
    const totalCount = videos.length;
    const scoredVideos = videos.filter((v) => hasRiskScore(v));

    const dangerCount = scoredVideos.filter((v) => getRiskValue(v) >= 0.7).length;
    const warningCount = scoredVideos.filter((v) => {
      const risk = getRiskValue(v);
      return risk >= 0.4 && risk < 0.7;
    }).length;
    const safeCount = scoredVideos.filter((v) => getRiskValue(v) < 0.4).length;

    const avgRisk =
      scoredVideos.length > 0
        ? Math.round(
            (scoredVideos.reduce((sum, v) => sum + getRiskValue(v), 0) /
              scoredVideos.length) *
              100
          )
        : 0;

    return [
      {
        label: "총 등록 영상",
        value: totalCount,
        desc: "업로드된 전체 영상 수",
      },
      {
        label: "고위험 영상",
        value: dangerCount,
        desc: "위험도 70% 이상",
      },
      {
        label: "주의 영상",
        value: warningCount,
        desc: "위험도 40~69%",
      },
      {
        label: "안전 영상",
        value: safeCount,
        desc: "위험도 40% 미만",
      }
    ];
  }, [videos]);

  const recentVideos = useMemo(() => {
    return [...videos].slice(0, 6);
  }, [videos]);

  function hasRiskScore(video) {
    const candidates = [
      video?.max_risk_score,
      video?.analysis?.max_risk_score,
      video?.analysis?.max_score,
      video?.max_score,
      video?.risk_score,
      video?.risk,
    ];

    return candidates.some((value) => {
      if (value === null || value === undefined || value === "") return false;
      return !Number.isNaN(Number(value));
    });
  }

  function getRiskValue(video) {
    const candidates = [
      video?.max_risk_score,
      video?.analysis?.max_risk_score,
      video?.analysis?.max_score,
      video?.max_score,
      video?.risk_score,
      video?.risk,
    ];

    for (const value of candidates) {
      if (value === null || value === undefined || value === "") continue;

      const num = Number(value);
      if (!Number.isNaN(num)) {
        return num;
      }
    }

    return 0;
  }

  function getRiskPercent(video) {
    return Math.round(getRiskValue(video) * 100);
  }

  function getStatusText(video) {
    if (!hasRiskScore(video)) return "미분석";

    const risk = getRiskValue(video);
    if (risk >= 0.7) return "고위험";
    if (risk >= 0.4) return "주의";
    return "안전";
  }

  function getRiskClass(video) {
    if (!hasRiskScore(video)) return "pending";

    const risk = getRiskValue(video);
    if (risk >= 0.7) return "danger";
    if (risk >= 0.4) return "warning";
    return "safe";
  }

  function formatDate(dateString) {
    if (!dateString) return "시간 정보 없음";

    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return "시간 정보 없음";

    return d.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getVideoTitle(video) {
    return video.title || video.name || video.filename || `영상 #${video.id}`;
  }

  function toAbsoluteUrl(path) {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${API_BASE}${path}`;
  }

  function getPreviewUrl(video) {
    return (
      toAbsoluteUrl(video.preview_file) ||
      toAbsoluteUrl(video.preview_url) ||
      toAbsoluteUrl(video.video_file) ||
      ""
    );
  }

  function getAnalysisSummary(video) {
    return (
      video?.summary ||
      video?.message ||
      video?.analysis?.summary ||
      video?.analysis?.message ||
      (hasRiskScore(video)
        ? `최대 위험도 ${getRiskPercent(video)}%로 분석되었습니다.`
        : "아직 분석 결과가 없습니다.")
    );
  }

  return (
    <Layout>
      <div className="home-page">
        <section className="hero hero-service">
          <div className="hero-text">
            <span className="hero-badge">AI 기반 영상 위험 분석 플랫폼</span>
            <h1>폭력 영상 분석 및 판별 시스템</h1>
            <p>
              업로드된 영상에서 폭력, 충돌을 분석하고 위험도와
              결과를 보여줍니다.
            </p>

            <div className="hero-actions">
              <button onClick={() => navigate("/videos")}>영상 목록으로 이동</button>
            </div>
          </div>

          <div className="hero-panel">
            <div className="panel-card main-panel">
              <div className="panel-header">
                <span className="dot red"></span>
                <span className="dot yellow"></span>
                <span className="dot green"></span>
              </div>

              {recentVideos.length > 0 ? (
                (() => {
                  const topVideo = recentVideos[0];

                  return (
                    <>
                      <div className="analysis-preview">
                        <div className="preview-thumbnail">
                          {getPreviewUrl(topVideo) ? (
                            <video
                              src={getPreviewUrl(topVideo)}
                              className="preview-thumbnail-video"
                              muted
                              playsInline
                              preload="metadata"
                              controls
                            />
                          ) : (
                            <div className="play-icon">▶</div>
                          )}
                        </div>

                        <div className="preview-info">
                          <div className="preview-row">
                            <span>제목</span>
                            <strong>{getVideoTitle(topVideo)}</strong>
                          </div>
                          <div className="preview-row">
                            <span>상태</span>
                            <strong>{topVideo.status || getStatusText(topVideo)}</strong>
                          </div>
                          <div className="preview-row">
                            <span>최대 위험도</span>
                            <strong className={`risk-text ${getRiskClass(topVideo)}`}>
                              {hasRiskScore(topVideo)
                                ? `${getRiskPercent(topVideo)}%`
                                : "미분석"}
                            </strong>
                          </div>
                          <div className="preview-row">
                            <span>등록 시간</span>
                            <strong>
                              {formatDate(topVideo.uploaded_at || topVideo.created_at)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="timeline-box">
                        <div className="timeline-label">분석 요약</div>
                        <div className="hero-summary-text">
                          {getAnalysisSummary(topVideo)}
                        </div>
                      </div>
                    </>
                  );
                })()
              ) : (
                <div className="empty-home-box">아직 등록된 영상이 없습니다.</div>
              )}
            </div>
          </div>
        </section>

        <section className="stats-section">
          <div className="section-title-row">
            <div>
              <h2>분석 현황</h2>
              <p>실제 등록된 영상 기준으로 집계됩니다.</p>
            </div>
          </div>

          <div className="stats-grid">
            {statsLoading
              ? [1, 2, 3, 4, 5].map((n) => (
                  <div className="stat-card skeleton-card" key={n}>
                    불러오는 중...
                  </div>
                ))
              : stats.map((item) => (
                  <div className="stat-card" key={item.label}>
                    <div className="stat-label">{item.label}</div>
                    <div className="stat-value">{item.value}</div>
                    <div className="stat-desc">{item.desc}</div>
                  </div>
                ))}
          </div>
        </section>

        <section className="recent-section">
          <div className="section-title-row">
            <div>
              <h2>최근 영상</h2>
              <p>등록된 최신 영상과 분석 결과를 빠르게 확인할 수 있습니다.</p>
            </div>
            <button
              className="text-link-btn"
              onClick={() => navigate("/videos")}
            >
              전체 보기 →
            </button>
          </div>

          {error ? (
            <div className="error-box">{error}</div>
          ) : loading ? (
            <div className="recent-grid">
              {[1, 2, 3].map((n) => (
                <div className="recent-card skeleton-card" key={n}>
                  불러오는 중...
                </div>
              ))}
            </div>
          ) : recentVideos.length === 0 ? (
            <div className="empty-home-box">
              아직 영상이 없습니다. 먼저 업로드해 주세요.
            </div>
          ) : (
            <div className="recent-grid">
              {recentVideos.map((video) => (
                <div
                  className="recent-card clickable-card"
                  key={video.id}
                  onClick={() => navigate(`/videos/${video.id}`)}
                >
                  <div className="recent-thumb">
                    {getPreviewUrl(video) ? (
                      <video
                        src={getPreviewUrl(video)}
                        className="recent-thumb-video"
                        muted
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <div className="thumb-overlay">영상 미리보기</div>
                    )}
                  </div>

                  <div className="recent-body">
                    <div className="recent-top">
                      <h3>{getVideoTitle(video)}</h3>
                      <span className={`status-badge ${getRiskClass(video)}`}>
                        {getStatusText(video)}
                      </span>
                    </div>

                    <p className="recent-summary">{getAnalysisSummary(video)}</p>

                    <div className="recent-meta">
                      <span>{formatDate(video.uploaded_at || video.created_at)}</span>
                      <span className={`risk-score ${getRiskClass(video)}`}>
                        {hasRiskScore(video)
                          ? `위험도 ${getRiskPercent(video)}%`
                          : "분석 대기"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

export default HomePage;