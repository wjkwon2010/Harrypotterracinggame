# Hogwarts Grand Prix — GitHub Cloud Save bundle

이 패키지는 기존 Hogwarts Grand Prix 게임에 GitHub 저장소 기반의 6자리 클라우드 저장을 추가한 버전입니다.

## 구성

- `index.html` — 게임 본체. 로컬 자동 저장 + JSON 백업 + 클라우드 저장 UI
- `server/` — Cloudflare Worker API. GitHub Contents API를 통해 저장 파일을 읽고 씁니다.
- `saves/` — 플레이어별 JSON 저장 파일이 생성되는 폴더

저장 데이터는 같은 GitHub 저장소의 `saves/000000.json` 형태로 들어갑니다. 실제 파일은 게임에서 클라우드 코드를 만들 때 생성됩니다.

## 먼저 알아둘 점

1. **GitHub 저장소는 Private로 설정하세요.** Public 저장소라면 `saves/*.json`도 인터넷에 공개됩니다.
2. 게임 HTML에는 GitHub 토큰을 절대 넣지 않습니다. 토큰은 Cloudflare Worker Secret에만 저장합니다.
3. GitHub Pages는 정적 사이트이므로 저장소에 직접 안전하게 쓰지 못합니다. 이 패키지는 같은 저장소를 Cloudflare Pages에 연결해 게임을 호스팅하고, Cloudflare Worker를 API로 사용합니다.
4. 6자리 코드는 저장 위치를 찾는 코드이지 강력한 비밀번호가 아닙니다. 민감한 개인정보는 저장하지 마세요. Cloudflare 대시보드에서 Worker 경로 `/api/*`에 Rate Limiting 규칙을 설정하는 것을 권장합니다.
5. 기존 브라우저 저장 데이터는 그대로 남습니다. 클라우드 코드를 생성하면 현재 캐릭터를 클라우드에 처음 업로드합니다.

---

## A. GitHub 저장소에 올리기 (Codespaces에서 압축 풀기)

1. 이 ZIP 파일을 GitHub 저장소 `Harrypotterracinggameg`의 루트에 업로드합니다.
2. 저장소에서 **Code → Codespaces → Create codespace on main**을 엽니다.
3. Codespaces 터미널에서 ZIP 파일이 저장소 루트에 보이는지 확인한 뒤 실행합니다.

```bash
unzip -o hogwarts-grand-prix-cloud.zip -d .
```

ZIP을 Codespaces 파일 업로드로 넣었다면 파일명이 다를 수 있으니 `ls`로 확인하고 실제 파일명으로 바꿔 실행하세요. 압축을 풀면 기존 `index.html`을 이 패키지 버전으로 교체합니다.

```bash
git add index.html server saves README.md .gitignore
git commit -m "Add GitHub-backed cloud saves"
git push
```

> 이미 압축을 로컬에서 풀어 파일들을 저장소에 업로드했다면 Codespaces에서 압축을 다시 풀 필요는 없습니다.

## B. GitHub 토큰 만들기

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens
2. Resource owner를 본인 계정으로 선택
3. Repository access는 `Only select repositories`로 지정하고 이 게임 저장소만 선택
4. Repository permissions에서 **Contents: Read and write**만 허용
5. 토큰을 생성하고 복사합니다. 토큰은 HTML, 저장소 파일, 채팅에 붙여 넣지 마세요.

## C. Cloudflare Worker 배포

Codespaces 터미널에서:

```bash
cd server
npx wrangler login
npx wrangler secret put GITHUB_TOKEN
```

명령을 실행하면 입력창이 나오므로 방금 만든 GitHub 토큰을 붙여 넣습니다. 이후:

```bash
npx wrangler deploy
```

배포가 끝나면 `https://hogwarts-grand-prix-save-api.<계정이름>.workers.dev`와 비슷한 주소가 나옵니다. 이 주소를 복사합니다.

`server/wrangler.toml`에는 기본 저장소 정보가 설정되어 있습니다.

```toml
GITHUB_OWNER = "wjkwon2010"
GITHUB_REPO = "Harrypotterracinggameg"
GITHUB_BRANCH = "main"
```

저장소 이름이나 기본 브랜치가 다르면 배포 전에 이 값을 수정하세요.

## D. 게임 사이트 배포

Private 저장소를 계속 Private로 유지하려면 Cloudflare Pages를 사용하세요.

1. Cloudflare 대시보드 → Workers & Pages → Create → Pages → Connect to Git
2. GitHub에서 `Harrypotterracinggameg` 저장소 선택
3. Framework preset은 **None**
4. Build command는 비워 두고, Build output directory는 `.` (저장소 루트)로 지정
5. 배포 후 게임 주소를 엽니다.

저장소를 공개해도 괜찮다면 기존 GitHub Pages를 계속 쓸 수 있지만, 이 경우 `saves/` 폴더의 플레이어 데이터도 공개된다는 점을 기억하세요.

## E. 게임에서 6자리 코드 연결

1. 게임을 열고 **Save & transfer** 화면으로 이동합니다.
2. **Set API address**를 누르고 C 단계에서 받은 Worker 주소를 붙여 넣습니다.
3. **Create 6-digit cloud code**를 누릅니다. 현재 캐릭터가 GitHub 저장소 `saves/`에 저장되고 코드가 표시됩니다.
4. 다른 기기에서도 게임을 열고 같은 Worker 주소를 설정한 뒤 **Load cloud code**에 6자리 코드를 입력합니다.
5. 이후 진행 상황은 자동으로 동기화됩니다. 네트워크가 끊겼을 때는 로컬 저장이 계속되고, 연결이 복구되면 다시 동기화를 시도합니다.

## API 확인

브라우저에서 Worker 주소 뒤에 `/api/health`를 붙여 열었을 때 다음과 비슷한 응답이 오면 정상입니다.

```json
{"ok":true,"service":"hogwarts-grand-prix-save-api"}
```

## 문제 해결

- `Server is not configured`: `GITHUB_TOKEN` Secret이 설정되지 않았거나 Worker를 다시 배포하지 않았습니다.
- GitHub read/write failed: 토큰의 저장소 선택 및 `Contents: Read and write` 권한, `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`를 확인하세요.
- `Save not found`: 코드를 다시 확인하거나 해당 저장 파일이 저장소 `saves/`에 있는지 확인하세요.
- 클라우드 저장 실패 시에도 현재 브라우저의 로컬 저장은 별도로 유지됩니다. **Export save**로 JSON 백업을 만들어 두세요.
