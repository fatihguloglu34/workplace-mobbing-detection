# Mobbing Risk API

Spring Boot ve Kotlin uygulaması MySQL kayıtlarını yönetir. `model/` altındaki yerel Python servisi, eğitimden gelen Logistic Regression pipeline’ıyla tahmin üretir.

## Çalıştırma

1. Yeni bir MySQL kurulumunda depo kökündeki `01_schema.sql`, `02_seed.sql` ve `04_manual_risk_assessments.sql` dosyalarını sırayla yükle. Kurulu bir `mobbing_risk` veritabanında yalnızca `04_manual_risk_assessments.sql` dosyasını uygula. Uygulama için şemaya okuma ve yazma izni olan bir MySQL kullanıcısı belirle.
2. Depo kökünden Python 3.12 ile model servisini çalıştır. Paket sürümleri modelin eğitim ortamına göre sabittir.

   ```bash
   python3.12 -m venv model/.venv
   model/.venv/bin/python -m pip install -r model/requirements.txt
   model/.venv/bin/python -m model.server
   ```

3. Ayrı bir terminalde JDK 27 ile backend’i başlat. MySQL bağlantısı `DB_URL`, `DB_USERNAME` ve `DB_PASSWORD` ortam değişkenlerinden okunur. Model adresi varsayılan olarak `http://127.0.0.1:8001` ve `MODEL_BASE_URL` ile ayarlanabilir.

   ```bash
   cd backend
   ./gradlew bootRun
   ```

`GET http://127.0.0.1:8080/api/health` backend, veritabanı ve model durumunu döndürür. İki servis varsayılan olarak yerel bağlantı dinler. API’nin kendi oturum açma mekanizması yoktur.

## API

### Aylık özetler ve manuel analizler

| İşlem | Yol |
|---|---|
| Ham gözlem bulunan çalışan-ayları listele | `GET /api/employee-months?period_month=2025-03-01&limit=100&offset=0` |
| Ham kayıtlardan aylık özeti ve varsa skoru getir | `GET /api/employee-months/33/2025-03-01` |
| Bir çalışan-ay için ham kayıtlara dayalı analiz çalıştır | `POST /api/risk-assessments/33/2025-03-01` |
| Kaydedilmiş ham veri analizlerini filtrele | `GET /api/risk-assessments?employee_id=33&period_month=2025-03-01` |
| Manuel analizleri listele | `GET /api/manual-analyses?employee_id=33&period_month=2025-03-01` |
| Manuel analiz oku | `GET /api/manual-analyses/{id}` |
| Manuel analiz oluştur ve puanla | `POST /api/manual-analyses` |
| Manuel analiz girdisini değiştir ve yeniden puanla | `PUT /api/manual-analyses/{id}` |
| Manuel analizi sil | `DELETE /api/manual-analyses/{id}` |

Aylık özetin `features` alanında model girdileri, `assessment` alanında kaydedilmiş sonuç bulunur. Analiz henüz çalıştırılmadıysa `assessment` boş olur. Ham gözlem bulunmayan dönemler `404` döner.

Manuel analiz için `POST` ve `PUT` aynı gövdeyi alır:

```json
{
  "employee_id": 33,
  "period_month": "2025-03-01",
  "summary": {
    "attendance": { "overtime_hours": 8, "weekend_work_days": 1 },
    "tasks": { "total": 12, "after_hours": 2, "short_deadline": 3 },
    "requests": { "total": 4, "answered": 1, "unresolved": 3, "average_response_hours": 6 }
  }
}
```

Form `attendance`, `leaves`, `tasks`, `requests`, `meetings`, `feedback` ve `performance` gruplarını destekler. Atlanan gruplar o ay gözlem bulunmadığını ifade eder. Model girdisindeki oranlar ve performans farkını backend hesaplar. [Form alanları](src/main/kotlin/com/workplacemobbing/backend/manual-analysis/ManualAnalysisRequest.kt)

Manuel girdiler, hesaplanan özellikler ve skor `manual_risk_assessments` tablosunda birlikte saklanır. Aynı çalışan ve ay için birden fazla manuel analiz tutulabilir. Model erişilemezse manuel girdi kaydedilir ve `status` alanı `analysis_failed` döner. Aynı gövdeyle `PUT` isteği yeniden puanlar.

### Ham kayıt işlemleri

| İşlem | Yol |
|---|---|
| CRUD kaynaklarını listele | `GET /api/records` |
| Kayıtları listele | `GET /api/records/{resource}?limit=100&offset=0` |
| Kayıt oku | `GET /api/records/{resource}/{id}` |
| Kayıt oluştur | `POST /api/records/{resource}` |
| Alanları güncelle | `PATCH /api/records/{resource}/{id}` |
| Kaydı sil | `DELETE /api/records/{resource}/{id}` |

İstek gövdesinde şemanın İngilizce sütun adları kullanılır. Örneğin, `POST /api/records/departments` için `{"name":"Research"}` gönderilir. Çalışan silme isteği çalışanın `termination_date` alanını doldurur ve geçmiş kayıtlarını korur.

Model girdisini etkileyen kayıt değişiklikleri ilgili çalışan-ay sonuçlarını yeniden hesaplatır. Yazma yanıtındaki `analyses` alanı her dönem için `scored`, `no_features` veya `analysis_failed` durumunu içerir. Başarısız analizde ham kayıt korunur, önceki skor sistemden çıkarılır ve manuel analiz isteği tekrar çalıştırılabilir.

Skor `0–100` ölçeğinde gösterilir. Modelin pozitif sınıf çıktısı `0.29425591809758384` ve üzerindeyse seviye `high`, altında ise `low` olur. Tahmin mevcut kayıtların aylık özetini esas alır. Açık bir ayda yeni veri geldiğinde sonuç değişebilir. Sonuç, insan incelemesine yönelik bir risk göstergesidir.
