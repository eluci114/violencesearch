import React from "react";

const BASE_URL = "http://127.0.0.1:8000";

const toFullUrl = (path) => {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
};

function VideoCard({ video, onMoveDetail }) {
  const riskScore = Number(video.max_risk_score || 0).toFixed(3);
  const dangerText = video.is_dangerous ? "위험" : "안전";

  const previewUrl = video.preview_file
    ? toFullUrl(video.preview_file)
    : video.video_file
    ? toFullUrl(video.video_file)
    : "";

  return (
    <div
      className="video-card"
      onClick={() => onMoveDetail(video.id)}
    >
      {/* 왼쪽: 정보 */}
      <div className="video-card-left">
        <h3>{video.title}</h3>
        <p><strong>ID:</strong> {video.id}</p>
        <p><strong>상태:</strong> {video.status}</p>
        <p><strong>최대 위험도:</strong> {riskScore}</p>
        <p><strong>위험 여부:</strong> {dangerText}</p>
      </div>

      {/* 오른쪽: 썸네일 */}
      <div className="video-card-right">
        {previewUrl ? (
          <video
            src={previewUrl}
            muted
            loop
            playsInline
            className="video-thumbnail"
            onMouseEnter={(e) => e.target.play()}
            onMouseLeave={(e) => {
              e.target.pause();
              e.target.currentTime = 0;
            }}
          />
        ) : (
          <div className="video-placeholder">
            No Preview
          </div>
        )}
      </div>
    </div>
  );
}

export default VideoCard;