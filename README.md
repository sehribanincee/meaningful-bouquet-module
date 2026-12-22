# Meaningful Bouquet Module (Flower-Shop)

**Kendi Buketini Daha Anlamlı Yarat** akışı için geliştirilen; amaç, alıcı/bağ, renk, mevsimsel karakter, sap/bütçe, kart tonu ve zevk tercihlerine göre gerçek mağaza envanterinden anlamlı buket öneren ve tebrik kartı üreten modül.

## SENG456 Rubric Checklist

Bu modül, mevcut **Flower-Shop** mağaza akışını, sepet/sipariş sayfalarını ve `courier_mobile_app` yapısını bozmadan çoklu ajan orkestrasyonu ve kalite kapıları sağlar.

| # | Kriter | Kanıt / Dosya | Durum |
| :--- | :--- | :--- | :---: |
| 1 | Çoklu ajan topolojisi (Decider / Doer / Checker) | `docs/architecture.md` | Tamam |
| 2 | Bağlam izolasyonu ve harici durum (`work/*.md`) | `work/state.md`, `work/tasks.md`, `work/handoffs.md` | Tamam |
| 3 | Şema/kural doğrulama ve idempotent akış | `src/services/meaningfulBouquetService.ts`, `src/components/MeaningfulBouquetDrawer.tsx` | Tamam |
| 4 | HITL onay kapısı ve gizli veri koruması | `.claude/hooks/pre_tool_use.ps1` (`exit 2`) | Tamam |
| 5 | DAG kritik yol, slack ve fallback politikası | `work/runbook.md` (`localGreetingFallback` dahil) | Tamam |
| 6 | Otomatik tip ve build kalite kapısı | `.claude/hooks/stop_gate.ps1` (`exit 0`) | Tamam |
| 7 | Temiz depo senkronizasyonu ve teslim özeti | `README.md` (`meaningful/main` @ `2c01318` tabanlı) | Tamam |

### Hook Doğrulama Komutları

```powershell
powershell -ExecutionPolicy Bypass -File .\.claude\hooks\pre_tool_use.ps1 -TargetPath ".env"
powershell -ExecutionPolicy Bypass -File .\.claude\hooks\stop_gate.ps1