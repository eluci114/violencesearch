import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import VideoCard from "../components/VideoCard";
import api from "../api/client";

function VideoListPage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [videoFile, setVideoFile] = useState(null);

  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [searchKeyword, setSearchKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dangerFilter, setDangerFilter] = useState("");
  const [ordering, setOrdering] = useState("-uploaded_at");

  const fetchVideos = async () => {
    try {
      const params = {};

      if (searchKeyword.trim()) params.q = searchKeyword.trim();
      if (statusFilter) params.status = statusFilter;
      if (dangerFilter) params.is_dangerous = dangerFilter;
      if (ordering) params.ordering = ordering;

      const res = await api.get("/api/videos/", { params });

      if (Array.isArray(res.data?.results)) {
        setVideos(res.data.results);
      } else if (Array.isArray(res.data)) {
        setVideos(res.data);
      } else {
        setVideos([]);
      }
    } catch (err) {
      console.error(err);
      setMessage("영상 목록을 불러오지 못했습니다.");
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    await fetchVideos();
  };

  const handleResetFilters = async () => {
    setSearchKeyword("");
    setStatusFilter("");
    setDangerFilter("");
    setOrdering("-uploaded_at");

    try {
      const res = await api.get("/api/videos/", {
        params: { ordering: "-uploaded_at" },
      });

      if (Array.isArray(res.data?.results)) {
        setVideos(res.data.results);
      } else if (Array.isArray(res.data)) {
        setVideos(res.data);
      } else {
        setVideos([]);
      }
    } catch (err) {
      console.error(err);
      setMessage("영상 목록을 불러오지 못했습니다.");
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();

    if (!title || !videoFile) {
      setMessage("제목과 영상 파일을 입력하세요.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("video_file", videoFile);
    formData.append("status", "uploaded");
    formData.append("duration", 0);
    formData.append("max_risk_score", 0);

    try {
      setLoading(true);
      setMessage("영상 업로드 중...");

      await api.post("/api/videos/", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setTitle("");
      setVideoFile(null);
      setMessage("업로드 완료");
      fetchVideos();
    } catch (err) {
      console.error(err);
      setMessage("업로드 실패");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <section className="page-header-block">
        <h1>영상 목록</h1>
        <p>영상을 업로드하고 확인할 수 있습니다.</p>
      </section>

      <section className="card">
        <h2>영상 업로드</h2>
        <form className="upload-form" onSubmit={handleUpload}>
          <input
            type="text"
            placeholder="영상 제목 입력"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="file"
            accept="video/*,.avi,.mp4,.mov,.mkv"
            onChange={(e) => setVideoFile(e.target.files[0])}
          />
          <button type="submit" disabled={loading}>
            업로드
          </button>
        </form>
      </section>

      <section className="card">


        <form className="filter-form" onSubmit={handleSearch}>
          <div className="filter-row">
            <input
              type="text"
              placeholder="제목 검색"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">전체 상태</option>
              <option value="uploaded">uploaded</option>
              <option value="processing">processing</option>
              <option value="done">done</option>
              <option value="failed">failed</option>
            </select>

            <select
              value={dangerFilter}
              onChange={(e) => setDangerFilter(e.target.value)}
            >
              <option value="">전체 위험 여부</option>
              <option value="true">위험만</option>
              <option value="false">비위험만</option>
            </select>

            <select
              value={ordering}
              onChange={(e) => setOrdering(e.target.value)}
            >
              <option value="-uploaded_at">최신순</option>
              <option value="uploaded_at">오래된순</option>
              <option value="-max_risk_score">위험도 높은순</option>
              <option value="max_risk_score">위험도 낮은순</option>
              <option value="title">제목 오름차순</option>
              <option value="-title">제목 내림차순</option>
            </select>

            <button type="submit" disabled={loading}>
              검색
            </button>

            <button
              type="button"
              onClick={handleResetFilters}
              disabled={loading}
            >
              초기화
            </button>
          </div>
        </form>

        {videos.length === 0 ? (
          <div className="empty-box">조건에 맞는 영상이 없습니다.</div>
        ) : (
          <div className="video-list">
            {videos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                onMoveDetail={(id) => navigate(`/videos/${id}`)}
              />
            ))}
          </div>
        )}
      </section>

      {message && <div className="toast">{message}</div>}
    </Layout>
  );
}

export default VideoListPage;