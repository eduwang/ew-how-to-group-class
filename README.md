# 수업 프로젝트 관리 시스템

> 융합교육을 위한 기초프로그래밍 수업의 조 편성 및 프로젝트 현황을 관리하는 웹 애플리케이션입니다.

---

## 📋 목차

- [주요 기능](#-주요-기능)
- [기술 스택](#-기술-스택)
- [프로젝트 구조](#-프로젝트-구조)
- [설치 및 실행](#-설치-및-실행)
- [환경 변수 설정](#️-환경-변수-설정)
- [배포](#-배포)
- [사용 방법](#-사용-방법)
- [보안](#-보안)
- [개발자](#-개발자)

---

## ✨ 주요 기능

### 👨‍🎓 학생 기능

| 기능 | 설명 |
|------|------|
| **Google 계정 로그인** | Google ID를 통한 간편 로그인 |
| **식별 코드 입력** | 관리자가 발급한 5자리 식별 코드로 계정 연결 |
| **프로젝트 정보 관리** | 프로젝트 주제, 진행 상황, 제작 URL 업데이트 |
| **조 편성 결과 확인** | 자신이 속한 조 및 전체 조 편성 현황 조회 |

### 👨‍💼 관리자 기능

| 기능 | 설명 |
|------|------|
| **학생 정보 관리** | 학생 정보 추가, 수정, 삭제 및 식별 코드 발급 |
| **조 편성 관리** | 드래그 앤 드롭으로 학생을 조에 배정 |
| **자동 배치** | 설정한 조 개수와 인원 수에 따라 자동으로 학생 배치 |
| **조 정보 관리** | 각 조의 제목과 설명 추가/수정 |
| **관리자 권한** | 특별 코드(`12345`) 입력 시 관리자 권한 부여 |

---

## 🛠 기술 스택

| 카테고리 | 기술 |
|---------|------|
| **빌드 도구** | Vite 7.2.4 |
| **인증 및 데이터베이스** | Firebase (Authentication, Firestore) |
| **UI 라이브러리** | SweetAlert2 |
| **언어** | JavaScript (ES6+) |
| **스타일** | CSS3 |

---

## 📁 프로젝트 구조

```
ew-how-to-group-class/
├── public/
│   ├── _redirects          # Netlify SPA 라우팅 설정
│   └── vite.svg
├── src/
│   ├── admin.js            # 관리자 조 편성 관리 페이지
│   ├── firebaseConfig.js   # Firebase 설정
│   ├── main.js             # 메인 대시보드 페이지
│   ├── studentManagement.js # 학생 정보 관리 페이지
│   ├── styles.css          # 전역 스타일
│   └── viewer.js           # 조 편성 결과 뷰어 페이지
├── admin.html              # 관리자 페이지
├── index.html              # 메인 페이지
├── studentManagement.html  # 학생 관리 페이지
├── viewer.html             # 뷰어 페이지
├── vite.config.js          # Vite 설정
└── package.json
```

---

## 🚀 설치 및 실행

### 📌 사전 요구사항

- **Node.js** 16.x 이상
- **npm** 또는 **yarn**
- **Firebase 프로젝트**

### 📥 설치

#### 1. 저장소 클론

```bash
git clone <repository-url>
cd ew-how-to-group-class
```

#### 2. 의존성 설치

```bash
npm install
```

#### 3. 환경 변수 설정

프로젝트 루트에 `.env` 파일을 생성하고 Firebase 설정을 추가합니다.

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_ADMIN_UID=your_admin_uid (선택사항)
```

### ▶️ 실행

#### 개발 서버 시작

```bash
npm run dev
```

브라우저에서 `http://localhost:3000` 접속

#### 프로덕션 빌드

```bash
npm run build
```

#### 빌드 결과 미리보기

```bash
npm run preview
```

---

## ⚙️ 환경 변수 설정

### ✅ 필수 환경 변수

| 변수명 | 설명 |
|--------|------|
| `VITE_FIREBASE_API_KEY` | Firebase API 키 |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase 인증 도메인 |
| `VITE_FIREBASE_PROJECT_ID` | Firebase 프로젝트 ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase 스토리지 버킷 |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase 메시징 발신자 ID |
| `VITE_FIREBASE_APP_ID` | Firebase 앱 ID |

### 🔧 선택 환경 변수

| 변수명 | 설명 |
|--------|------|
| `VITE_ADMIN_UID` | 관리자 UID (쉼표로 구분하여 여러 개 지정 가능) |

---

## 🌐 배포

### 🚀 Netlify 배포

#### 1. Netlify 대시보드 설정

- **빌드 명령**: `npm run build`
- **배포 디렉토리**: `dist`
- **Node 버전**: 18.x 이상

#### 2. 환경 변수 설정

Netlify 대시보드의 **Site settings > Environment variables**에서 모든 `VITE_` 환경 변수를 추가합니다.

#### 3. 자동 배포

GitHub 저장소와 연결하면 자동으로 배포됩니다.

### 🔥 Firebase 설정

1. Firebase Console에서 프로젝트 생성
2. Authentication에서 Google 로그인 활성화
3. Firestore Database 생성 (테스트 모드 또는 프로덕션 모드)
4. 웹 앱 추가 후 설정 정보를 환경 변수로 설정

---

## 📖 사용 방법

### 👨‍🎓 학생 사용자

#### 1. 로그인

- 메인 페이지에서 **"Google로 로그인"** 클릭
- Google 계정으로 로그인

#### 2. 식별 코드 입력

- 관리자가 발급한 **5자리 식별 코드** 입력
- 코드가 연결되면 대시보드로 이동

#### 3. 프로젝트 정보 업데이트

- **"내 프로젝트 정보 업데이트"** 버튼 클릭
- 프로젝트 주제, 진행 상황, 제작 URL 입력 후 저장

### 👨‍💼 관리자

#### 1. 관리자 권한 획득

- 로그인 후 식별 코드 입력 화면에서 `12345` 입력
- 또는 환경 변수에 설정된 UID로 로그인

#### 2. 학생 정보 관리 (`/studentManagement.html`)

- 학생 정보 추가, 수정, 삭제
- 식별 코드 자동 생성 및 복사

#### 3. 조 편성 관리 (`/admin.html`)

- 조 개수 및 조별 인원 수 설정
- 드래그 앤 드롭으로 학생을 조에 배정
- **"자동 배치"** 버튼으로 자동 배정
- 각 조의 제목과 설명 추가/수정
- 변경사항 저장

---

## 🔐 보안

- ✅ Firebase Authentication을 통한 안전한 인증
- ✅ Firestore 보안 규칙 설정 권장
- ✅ 환경 변수를 통한 민감 정보 관리
- ✅ 관리자 권한 이중 확인 (UID 목록 + isAdmin 필드)

---

## 📝 라이선스

이 프로젝트는 교육 목적으로 제작되었습니다.

---

## 👨‍💻 개발자

**Made by Hyowon Wang**

---

**융합교육을 위한 기초프로그래밍(2025-2)**



