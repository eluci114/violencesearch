# CCTV 영상 폭력 감지 (Violence Detection)

**저장소:** [github.com/eluci114/violencesearch](https://github.com/eluci114/violencesearch)

CCTV·감시 영상을 업로드하면 **3D ResNet(R3D-18)** 기반 모델로 구간별 폭력(격투) 가능성을 추정하고, 의심 구간을 목록·리포트로 보여주는 **Django REST API + React** 웹 애플리케이션입니다.

## 바이브 코딩

이 저장소는 **바이브 코딩**(AI와 대화하며 흐름에 맡겨 빠르게 만들고 다듬는 방식)으로 기획·구현·문서화가 이루어졌습니다. 아이디어를 올리고, 돌아가는 코드를 우선 확보한 뒤 README·설정·배포 준비를 차례로 정리하는 식으로 진행했습니다.

```bash
git clone https://github.com/eluci114/violencesearch.git
cd violencesearch
```

로컬 프로젝트를 처음 연결해 푸시할 때(저장소가 비어 있는 경우):

```bash
git init
git remote add origin https://github.com/eluci114/violencesearch.git
git add .
git commit -m "Initial commit"
git branch -M main
git push -u origin main
```

## 주요 기능

- **영상 업로드·목록·필터**: 제목 검색, 상태(`uploaded` / `processing` / `done` / `failed`), 위험 여부(`is_dangerous`), 정렬 옵션
- **미리보기 변환**: 업로드 후 FFmpeg로 MP4 프리뷰 생성
- **AI 분석**: 슬라이딩 윈도우(16프레임, stride 4)로 클립 단위 추론 → 스코어 스무딩 → 히스테리시스로 이벤트 구간 검출 → 짧은 구간 제거
- **위험 판정**: 영상 전체 `max_risk_score`가 **0.7 이상**이면 `is_dangerous = true`
- **이벤트·리포트 API**: 구간별 시작/종료 시각, 위험 점수, 피크 시각 등 저장 및 조회

## 기술 스택

| 구분 | 사용 기술 |
|------|-----------|
| 백엔드 | Django 6, Django REST Framework, django-cors-headers |
| DB | MySQL |
| AI | PyTorch, torchvision `r3d_18` (FC를 2클래스로 교체), OpenCV |
| 프론트엔드 | React 19, React Router 7, Axios |

## 모델·추론 개요

- 가중치 경로: `backend/ai/weights/best_r3d18_rwF2000.pth` ([`model_loader.py`](backend/ai/model_loader.py))
- 입력 클립: 112×112, Kinetics-1k 계열 정규화(mean/std) 적용 ([`inference.py`](backend/ai/inference.py))
- 디바이스: CUDA 사용 가능 시 GPU, 아니면 CPU

> **저장소에 가중치 파일이 없을 수 있습니다.** 학습 산출물을 위 경로에 두거나, `model_loader.py`의 `MODEL_PATH`를 환경에 맞게 수정하세요.

## 프로젝트 구조

```
violence/
├── backend/                 # Django 프로젝트
│   ├── config/              # settings, urls
│   ├── videos/              # 영상 업로드·CRUD·리포트
│   ├── analysis/            # 의심 이벤트·분석 실행 API
│   └── ai/                  # 추론 파이프라인 (inference, interface, weights)
└── frontend/                # React SPA (목록·상세·리포트)
```

## 사전 요구사항

- **Python 3.10+** (프로젝트에 맞는 버전 권장)
- **Node.js** (React 개발 서버용)
- **MySQL** 서버 및 데이터베이스
- **FFmpeg** (프리뷰 변환용) — 현재 코드는 Windows 경로가 하드코딩되어 있습니다 ([`videos/services.py`](backend/videos/services.py)의 `FFMPEG_PATH`). 다른 OS를 쓰면 해당 경로를 `ffmpeg` 실행 파일로 바꾸세요.
- (선택) **NVIDIA GPU + CUDA** — 추론 속도 향상

## 백엔드 설정

1. MySQL에 DB를 만든 뒤, 비밀 설정 파일을 만듭니다.

   ```bash
   cp backend/config/settings_local.py.example backend/config/settings_local.py
   ```

   `settings_local.py` 안의 `SECRET_KEY`, `DATABASES` 등을 본인 환경에 맞게 수정합니다. 이 파일은 **`.gitignore`에 포함되어 커밋되지 않습니다.**

   환경 변수만 쓰는 경우에는 `settings_local.py` 없이도 동작합니다. 지원 변수: `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, `MYSQL_PORT`.

2. 학습 가중치 `best_r3d18_rwF2000.pth`를 `backend/ai/weights/`에 두세요. `*.pth`는 Git에서 제외됩니다.

3. 가상환경 생성 후 의존성 설치(저장소 루트의 [`requirements.txt`](requirements.txt)):

   ```bash
   pip install -r requirements.txt
   ```

   MySQL 드라이버는 `mysqlclient` 대신 `PyMySQL` 등을 쓰는 경우 `settings.py`에서 엔진 설정을 맞춰야 할 수 있습니다.

4. 마이그레이션 및 서버 실행:

   ```bash
   cd backend
   python manage.py migrate
   python manage.py runserver 0.0.0.0:8000
   ```

   개발 시 프론트의 Axios 기본 URL이 `http://localhost:80`으로 되어 있으므로([`frontend/src/api/client.js`](frontend/src/api/client.js)), **리버스 프록시로 80에 Django를 올리거나** 개발 중에는 `baseURL`을 실제 백엔드 주소(예: `http://127.0.0.1:8000`)로 통일하는 것이 좋습니다. 일부 컴포넌트는 미디어 URL용으로 `127.0.0.1:8000`을 참조합니다.

## 프론트엔드 실행

```bash
cd frontend
npm install
npm start
```

## API 요약

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET/POST | `/api/videos/` | 목록(쿼리: `q`, `status`, `is_dangerous`, `ordering`) / 업로드 생성 |
| GET/DELETE | `/api/videos/<id>/` | 상세·삭제 |
| GET | `/api/videos/<video_id>/report/` | 영상 요약 + 이벤트 리포트 |
| GET | `/api/analysis/video/<video_id>/` | 해당 영상의 의심 이벤트 목록 |
| POST | `/api/analysis/run/<video_id>/` | AI 분석 실행 및 DB 반영 |

미디어 파일은 `DEBUG=True`일 때 [`config/urls.py`](backend/config/urls.py)에서 `/media/`로 서빙됩니다.

## 보안·운영 참고

- 루트 [`.gitignore`](.gitignore)로 `backend/config/settings_local.py`, `.env`, `backend/media/`, `*.pth` 등이 커밋에서 제외됩니다. 공개 저장소에는 [`settings_local.py.example`](backend/config/settings_local.py.example)만 올라갑니다.
- `DEBUG`, `CORS_ALLOW_ALL_ORIGINS`는 **개발용** 기본입니다. 배포 시 `settings_local.py` 또는 환경 변수로 조정하세요.

## 라이선스

별도 라이선스 파일이 없다면 저장소 소유자가 정책을 추가하면 됩니다.

---

문의·이슈는 [Issues](https://github.com/eluci114/violencesearch/issues)를 이용해 주세요.
