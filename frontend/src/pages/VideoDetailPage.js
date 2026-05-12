import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/client";

function VideoDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef(null);

  const [video, setVideo] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [activeIndex, setActiveIndex] = useState(null);

  const BASE_URL = "http://127.0.0.1:8000";
  const DANGER_THRESHOLD = 0.6;

  const toFullUrl = (path) => {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) {
      return path;
    }
    return `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  };

  const formatNumber = (value, digits = 3) => {
    const num = Number(value);
    if (Number.isNaN(num)) return (0).toFixed(digits);
    return num.toFixed(digits);
  };

  const formatTime = (value, digits = 2) => {
    const num = Number(value);
    if (Number.isNaN(num)) return (0).toFixed(digits);
    return num.toFixed(digits);
  };

  const videoUrl = video?.preview_file
    ? toFullUrl(video.preview_file)
    : video?.video_file
    ? toFullUrl(video.video_file)
    : "";

  const fetchVideo = async () => {
    try {
      const res = await api.get(`/api/videos/${id}/`);
      setVideo(res.data);
    } catch (err) {
      console.error(err);
      setMessage("영상 정보를 불러오지 못했습니다.");
    }
  };

  const fetchEvents = async () => {
    try {
      const res = await api.get(`/api/analysis/video/${id}/`);
      setEvents(res.data || []);
      setActiveIndex(null);
    } catch (err) {
      console.error(err);
      setMessage("분석 결과를 불러오지 못했습니다.");
    }
  };

  useEffect(() => {
    fetchVideo();
    fetchEvents();
  }, [id]);

  const handleAnalyze = async () => {
    try {
      setLoading(true);
      setMessage("분석 중...");
      await api.post(`/api/analysis/run/${id}/`);
      await fetchVideo();
      await fetchEvents();
      setMessage("분석 완료");
    } catch (err) {
      console.error(err);
      setMessage("분석 실패");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    const ok = window.confirm("이 영상을 삭제할까요?");
    if (!ok) return;

    try {
      setLoading(true);
      setMessage("영상 삭제 중...");
      await api.delete(`/api/videos/${id}/`);
      navigate("/videos");
    } catch (err) {
      console.error(err);
      setMessage("삭제 실패");
    } finally {
      setLoading(false);
    }
  };

  const playEvent = (event, index) => {
    if (!videoRef.current) return;

    const targetTime =
      event.peak_time !== undefined && event.peak_time !== null
        ? Number(event.peak_time)
        : Number(event.start_time || 0);

    videoRef.current.currentTime = targetTime;
    videoRef.current.play();
    setActiveIndex(index);
  };

  const playPrev = () => {
    if (events.length === 0) return;

    if (activeIndex === null) {
      playEvent(events[0], 0);
      return;
    }

    if (activeIndex <= 0) return;
    playEvent(events[activeIndex - 1], activeIndex - 1);
  };

  const playNext = () => {
    if (events.length === 0) return;

    if (activeIndex === null) {
      playEvent(events[0], 0);
      return;
    }

    if (activeIndex >= events.length - 1) return;
    playEvent(events[activeIndex + 1], activeIndex + 1);
  };

  // 이벤트들 중 최대 점수
  const maxEventRisk = useMemo(() => {
    if (events.length === 0) return 0;
    return Math.max(...events.map((e) => Number(e.risk_score || 0)));
  }, [events]);

  // 영상 전체 점수는 backend max_risk_score를 우선 사용
  const videoRiskScore = Number(video?.max_risk_score || 0);

  // 최종 표시는 "이벤트가 없어도" 영상 점수를 그대로 유지
  const finalRiskScore = Math.max(videoRiskScore, maxEventRisk);

  const finalResultText =
    finalRiskScore >= DANGER_THRESHOLD
      ? "이 영상은 싸움(학대 의심) 영상입니다."
      : "이 영상은 비폭력(정상) 영상입니다.";

  const finalResultClass =
    finalRiskScore >= DANGER_THRESHOLD ? "danger" : "safe";

  return (
    <Layout>
      <section className="page-header-block">
        <button className="back-button" onClick={() => navigate("/videos")}>
          ← 목록으로
        </button>
        <h1>영상 상세 분석</h1>
      </section>

      {!video ? (
        <div className="card">영상 정보를 불러오는 중...</div>
      ) : (
        <>
          <section className="card">
            <div className="detail-top">
              <div>
                <h2>{video.title}</h2>
                <p><strong>ID:</strong> {video.id}</p>
                <p><strong>상태:</strong> {video.status}</p>
                <p>
                  <strong>영상 최대 위험도:</strong> {formatNumber(videoRiskScore)}
                </p>
                <p>
                  <strong>이벤트 최대 위험도:</strong> {formatNumber(maxEventRisk)}
                </p>
                <p>
                  <strong>최종 표시 점수:</strong> {formatNumber(finalRiskScore)}
                </p>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button onClick={handleAnalyze} disabled={loading}>
                  분석 실행
                </button>

                <button
                  onClick={() => navigate(`/reports/${id}`)}
                  disabled={loading}
                >
                  리포트 보기
                </button>

                <button onClick={handleDelete} disabled={loading}>
                  삭제
                </button>
              </div>
            </div>

            {videoUrl && (
              <div className="video-player-wrap">
                <video
                  ref={videoRef}
                  className="video-player"
                  controls
                  src={videoUrl}
                />
              </div>
            )}

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button onClick={playPrev} disabled={events.length === 0}>
                이전 위험구간
              </button>
              <button onClick={playNext} disabled={events.length === 0}>
                다음 위험구간
              </button>
            </div>
          </section>

          <section className="card">
            <h2>최종 판정</h2>
            <div className={`result-banner ${finalResultClass}`}>
              <h3>{finalResultText}</h3>
              <p>최종 위험 점수: {formatNumber(finalRiskScore)}</p>
              <p>판정 기준값: {formatNumber(DANGER_THRESHOLD)}</p>
            </div>

            <div className="summary-grid">
              <div className="summary-item">
                <span>검출 이벤트 수</span>
                <strong>{events.length}</strong>
              </div>
              <div className="summary-item">
                <span>최대 위험 점수</span>
                <strong>{formatNumber(finalRiskScore)}</strong>
              </div>
            </div>
          </section>

          <section className="card">
            <h2>의심 구간 목록</h2>
            {events.length === 0 ? (
              <div className="empty-box">
                검출된 의심 구간은 없습니다.
                하지만 영상 전체 위험 점수는 위에 그대로 표시됩니다.
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>시작 시간</th>
                      <th>종료 시간</th>
                      <th>지속 시간</th>
                      <th>위험도</th>
                      <th>피크 시간</th>
                      <th>피크 점수</th>
                      <th>라벨</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((e, index) => (
                      <tr
                        key={e.id}
                        onClick={() => playEvent(e, index)}
                        style={{
                          cursor: "pointer",
                          backgroundColor:
                            activeIndex === index ? "#ffe7e7" : "white",
                        }}
                      >
                        <td>{formatTime(e.start_time)}s</td>
                        <td>{formatTime(e.end_time)}s</td>
                        <td>{formatTime(e.duration)}s</td>
                        <td>{formatNumber(e.risk_score)}</td>
                        <td>{formatTime(e.peak_time)}s</td>
                        <td>{formatNumber(e.peak_score)}</td>
                        <td>{e.label || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {message && <div className="toast">{message}</div>}
    </Layout>
  );
}

export default VideoDetailPage;