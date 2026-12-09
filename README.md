# 스마트도시 경진대회 심사 웹앱 (Netlify 배포용)

2026 KT cs 디지털새싹 경진대회 휴대폰 심사 앱입니다.

- 심사위원 화면: `https://내사이트.netlify.app`
- 관리자 화면: `https://내사이트.netlify.app/admin` (관리자 PIN 필요)
- 점수 저장: Netlify Functions(`/api/...`) + Netlify Blobs. 별도 데이터베이스 가입이 필요 없습니다.

## 폴더 구성

```
smartcity-judge/
├─ public/index.html            심사위원·관리자 화면 (한 파일)
├─ netlify/functions/api.mjs    점수 저장 서버 (/api/*)
├─ netlify.toml                 배포 설정, /admin 주소 연결
├─ package.json                 서버에 필요한 패키지(@netlify/blobs)
└─ README.md
```

## 배포 순서

### 1. GitHub에 올리기
1. github.com 로그인 → 오른쪽 위 **+ → New repository**
2. 이름 `smartcity-judge`, **Private** 선택 → **Create repository**
3. 새 저장소 화면에서 **uploading an existing file** 클릭
4. 압축을 푼 `smartcity-judge` 폴더 **안의 내용 전체**(public, netlify, netlify.toml, package.json, README.md)를 끌어다 놓기
   - 폴더 구조가 그대로 올라가야 합니다. `netlify/functions/api.mjs` 경로가 보이는지 확인하세요.
5. 아래 **Commit changes** 클릭

### 2. Netlify에 연결하기
1. app.netlify.com 로그인 → **Add new project → Import an existing project**
2. **GitHub** 선택 → 권한 허용 → `smartcity-judge` 저장소 선택
3. 빌드 설정은 `netlify.toml`에서 자동으로 채워집니다. 그대로 두세요.
   - Publish directory: `public` / Functions directory: `netlify/functions`
4. **Deploy** 클릭

### 3. 관리자 PIN 정하기 (꼭!)
1. Netlify 사이트 화면 → **Project configuration → Environment variables → Add a variable**
2. Key: `ADMIN_PIN`, Value: 원하는 숫자(예: `1213`) → 저장
3. **Deploys → Trigger deploy → Deploy project**로 한 번 다시 배포해야 PIN이 적용됩니다.

### 4. 주소 바꾸기 (선택)
**Project configuration → Change project name** → 예: `smartcity-judge-2026`
→ 주소가 `https://smartcity-judge-2026.netlify.app`이 됩니다.

### 5. 대회 전 시험
1. 휴대폰으로 사이트 주소 열기 → 아무 선생님 이름 → 점수 몇 개 누르기 → 아래에 "저장됨" 확인
2. PC에서 `주소/admin` → PIN 입력 → 진행 현황에 점수가 보이는지 확인
3. 관리자 화면 **시험 점수 모두 지우기**를 두 번 눌러 시험 기록 삭제

### 6. 심사위원에게 공유
- 심사위원용: 사이트 주소 (QR로 만들어 붙여 두면 편합니다)
- 관리자용: `주소/admin` + PIN (KT cs 담당자에게만)

## 수정하고 싶을 때
GitHub에서 파일을 고치고 Commit 하면 Netlify가 1~2분 안에 자동으로 다시 배포합니다.
팀 이름·심사위원 이름·소속·지도 팀은 파일을 고치지 않고 관리자 화면 **심사위원·팀 설정**에서 바꿀 수 있습니다.

## 알아 둘 점
- 한 이름은 한 휴대폰에서만 쓸 수 있습니다. 휴대폰을 바꾸면 관리자 화면 진행 현황에서 **해제** 후 새 휴대폰에서 이름을 다시 누르세요. 점수는 지워지지 않습니다.
- **채점 마감하기**를 누르면 모든 심사위원이 점수를 바꿀 수 없습니다.
- 심사위원 화면은 8초마다, 관리자 화면은 3초마다 서버와 맞춥니다. 인터넷이 잠깐 끊겨도 누른 점수는 연결되면 다시 보냅니다.
