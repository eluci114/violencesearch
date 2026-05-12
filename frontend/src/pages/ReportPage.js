import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api/client";

function ReportPage() {
  const { videoId } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/api/videos/${videoId}/report/`);
      setReport(res.data);
    } catch (err) {
      console.error(err);
      setMessage("리포트를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [videoId]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <Layout>
        <div className="card">리포트를 불러오는 중...</div>
      </Layout>
    );
  }

  if (!report) {
    return (
      <Layout>
        <section className="page-header-block">
          <button className="back-button" onClick={() => navigate(-1)}>
            ← 뒤로가기
          </button>
          <h1>분석 리포트</h1>
        </section>

        <div className="card">
          리포트가 없거나 불러오기에 실패했습니다.
        </div>

        {message && <div className="toast">{message}</div>}
      </Layout>
    );
  }

  const { video, summary, top_event, events } = report;

  return (
    <Layout>
      <section className="page-header-block no-print">
        <button className="back-button" onClick={() => navigate(`/videos/${videoId}`)}>
          ← 상세로 돌아가기
        </button>
        <h1>분석 리포트</h1>
      </section>

      <section className="card no-print" style={{ display: "flex", gap: "10px" }}>
        <button onClick={handlePrint}>인쇄 / PDF 저장</button>
        <button onClick={() => navigate(`/videos/${videoId}`)}>영상 상세 보기</button>
      </section>

      <section className="card report-section">
        <h2>영상 정보</h2>
        <div className="summary-grid">
          <div className="summary-item">
            <span>영상 제목</span>
            <strong>{video?.title || "-"}</strong>
          </div>
          <div className="summary-item">
            <span>영상 ID</span>
            <strong>{video?.id ?? "-"}</strong>
          </div>
          <div className="summary-item">
            <span>상태</span>
            <strong>{video?.status || "-"}</strong>
          </div>
          <div className="summary-item">
            <span>길이</span>
            <strong>{Number(video?.duration || 0).toFixed(2)}s</strong>
          </div>
          <div className="summary-item">
            <span>업로드일</span>
            <strong>
              {video?.uploaded_at
                ? new Date(video.uploaded_at).toLocaleString()
                : "-"}
            </strong>
          </div>
          <div className="summary-item">
            <span>최대 위험도</span>
            <strong>{Number(video?.max_risk_score || 0).toFixed(3)}</strong>
          </div>
        </div>
      </section>

      <section className="card report-section">
        <h2>분석 요약</h2>

        <div
          className={`result-banner ${
            video?.is_dangerous ? "danger" : "safe"
          }`}
        >
          <h3>{summary?.verdict || "-"}</h3>
          <p>
            최대 위험 점수: {Number(summary?.top_risk_score || 0).toFixed(3)}
          </p>
          <p>검출 이벤트 수: {summary?.event_count ?? 0}</p>
        </div>

        <div className="summary-grid" style={{ marginTop: "16px" }}>
          <div className="summary-item">
            <span>최종 판정</span>
            <strong>{summary?.verdict || "-"}</strong>
          </div>
          <div className="summary-item">
            <span>최대 위험 점수</span>
            <strong>{Number(summary?.top_risk_score || 0).toFixed(3)}</strong>
          </div>
          <div className="summary-item">
            <span>이벤트 수</span>
            <strong>{summary?.event_count ?? 0}</strong>
          </div>
          <div className="summary-item">
            <span>위험 여부</span>
            <strong>{video?.is_dangerous ? "위험" : "안전"}</strong>
          </div>
        </div>
      </section>

      <section className="card report-section">
        <h2>최고 위험 구간</h2>

        {!top_event ? (
          <div className="empty-box">위험 구간이 없습니다.</div>
        ) : (
          <div className="summary-grid">
            <div className="summary-item">
              <span>시작 시간</span>
              <strong>{Number(top_event.start_time || 0).toFixed(2)}s</strong>
            </div>
            <div className="summary-item">
              <span>종료 시간</span>
              <strong>{Number(top_event.end_time || 0).toFixed(2)}s</strong>
            </div>
            <div className="summary-item">
              <span>지속 시간</span>
              <strong>{Number(top_event.duration || 0).toFixed(2)}s</strong>
            </div>
            <div className="summary-item">
              <span>위험도</span>
              <strong>{Number(top_event.risk_score || 0).toFixed(3)}</strong>
            </div>
            <div className="summary-item">
              <span>피크 시간</span>
              <strong>{Number(top_event.peak_time || 0).toFixed(2)}s</strong>
            </div>
            <div className="summary-item">
              <span>라벨</span>
              <strong>{top_event.label || "-"}</strong>
            </div>
          </div>
        )}
      </section>

      <section className="card report-section">
        <h2>의심 구간 전체 목록</h2>

        {!events || events.length === 0 ? (
          <div className="empty-box">검출된 이벤트가 없습니다.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>번호</th>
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
                {events.map((event, index) => (
                  <tr key={event.id}>
                    <td>{index + 1}</td>
                    <td>{Number(event.start_time || 0).toFixed(2)}s</td>
                    <td>{Number(event.end_time || 0).toFixed(2)}s</td>
                    <td>{Number(event.duration || 0).toFixed(2)}s</td>
                    <td>{Number(event.risk_score || 0).toFixed(3)}</td>
                    <td>{Number(event.peak_time || 0).toFixed(2)}s</td>
                    <td>{Number(event.peak_score || 0).toFixed(3)}</td>
                    <td>{event.label || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {message && <div className="toast">{message}</div>}
    </Layout>
  );
}

export default ReportPage;