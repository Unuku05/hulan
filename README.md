# HRfitness pro academy — Фитнесс + Сургалтын систем

React (Vite) · Django REST · PostgreSQL (pgAdmin4) · Android (Capacitor)
6 дүр: Гишүүн, Ресепшион, Дасгажуулагч, Багш, Сурагч, Админ.

## 1. Локал дээр ажиллуулах
**PostgreSQL:** pgAdmin4 дээр `fitedu` нэртэй database үүсгэнэ.
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env        # DB_PASSWORD гэх мэтийг засна
python manage.py migrate
python manage.py seed --demo   # админ, үнэ, 40 локер, бараа + туршилтын 6 дүр
python manage.py runserver
```
```bash
cd frontend && npm install && npm run dev      # http://localhost:5173
```
Бүртгэлийн баталгаажуулах кодыг Gmail-ээр илгээхийн тулд `backend/.env` файлд Gmail хаягаа `EMAIL_HOST_USER`, Google Account → Security → 2-Step Verification → App passwords-оос үүсгэсэн зайгүй 16 тэмдэгт App Password-ийг `EMAIL_HOST_PASSWORD` талбарт оруулна. `DEFAULT_FROM_EMAIL`-ийг мөн тухайн Gmail хаягтай ижил болгоно. Энгийн Gmail нууц үг ашиглахгүй. Gmail тохиргоогүй хөгжүүлэлтийн үед код backend-ийн консолд хэвлэгдэнэ.
Туршилтын нэвтрэлт (зөвхөн `--demo`): admin@/trainer@/teacher@/reception@/member@/student@fitedu.mn, нууц үг `admin123`, `trainer123` … `student123`. **Бодит ажиллагаанд `--demo`-гүй ажиллуулж, админы нууц үгийг солино.**
Тест: `DB_ENGINE=sqlite python manage.py test` (7 тест).

## 2. Сервер (Play Store-д заавал HTTPS API хэрэгтэй)
Домэйнтой VPS дээр:
```bash
cp .env.example .env   # бөглөнө
docker compose up -d --build
```
`.env` дотор `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`-ийг Gmail хаяг болон App Password-аар бөглөнө.
QPay QR үүсгэх бол `backend/.env` эсвэл серверийн environment-д фитнессийн Bank3 дансны `BANK3_EMAIL`, `BANK3_PASSWORDHASH` (нэвтрэх нууц үгийн SHA-256 hex) утгыг тохируулна. Эдгээр утгыг frontend-д эсвэл репозиторт бүү байршуул. Төлбөр цэснээс QPay сонгоход backend QR үүсгэж, төлөлтийг 4 секунд тутам шалгана; төлөгдмөгц төлбөр ба гишүүнчлэлийг автоматаар бүртгэнэ.
Caddy HTTPS сертификатыг автоматаар авна. Өдөр бүр хугацаа дуусах мэдэгдэл: cron-д `python manage.py notify_expiring`.

## 3. Android AAB гаргах
`frontend/.env.production` дотор `VITE_API_URL=https://api.your-domain.mn` гэж өөрийн домэйнийг бичнэ.

**Keystore (нэг удаа, АЮУЛГҮЙ ХАДГАЛНА — алдвал апп шинэчилж чадахгүй):**
```bash
keytool -genkey -v -keystore fitedu-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias fitedu
cp frontend/android/keystore.properties.example frontend/android/keystore.properties   # утгуудыг бөглөнө
```
**Арга A — таны компьютер (Android Studio + JDK 21 + Node 24):**
```bash
cd frontend && npm install && npm run android:bundle
# → frontend/android/app/build/outputs/bundle/release/app-release.aab
```
**Арга B — GitHub Actions:** repo-д push хийгээд Settings → Secrets-д `KEYSTORE_BASE64` (`base64 -w0 fitedu-release.jks`), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`, `API_URL` нэмнэ. Actions → "Build Android AAB" → Run. Артефактаас `.aab` татна.

## 4. Play Store
1. play.google.com/console → Google Play Developer данс (нэг удаа $25).
2. Create app → HRfitness pro academy, Free.
3. `playstore/store-listing.md` дахь тайлбар, зураг; `playstore/privacy-policy.md`-г өөрийн вэбэд байршуулаад URL-г өгнө (`{{...}}`-г бөглөнө).
4. Data safety, Content rating, App access (туршилтын данс) бөглөнө.
5. Production → Create release → `.aab` upload → Review → Publish. Шинэ хувийн данс бол эхлээд 12 тестлэгчтэй 14 хоногийн closed testing шаардана.
6. Шинэчлэлт бүрт `VERSION_CODE`-г нэмнэ (CI автоматаар).

## Тайлбар
- Төлбөр: ресепшин дээр бэлэн/картыг гараар баталгаажуулна; QPay төлөлтийг Bank3 QR API-аар шалгаж автоматаар бүртгэнэ.
- Фитнессийн нэр, лого, уриа, утас, Facebook/Instagram: Админ → Тохиргоо.
