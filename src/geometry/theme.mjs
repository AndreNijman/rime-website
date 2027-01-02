// ─── ThemeSet (web) ──────────────────────────────────────────────────────────
// rime-shell's theme/ThemeSet.qml radii at scale 1, with SettingsService.qml's
// shipped corner radius (17), and the radii the top bar's own parts take from
// it (src/bar/BarCard.qml, BarTile.qml, BarButton.qml).
// ─────────────────────────────────────────────────────────────────────────────
const corner = 17;
export const T1 = {
  cornerRadius: corner,
  radiusS: Math.round(corner * 0.47),   // BarButton: a control in the bar
  radiusM: Math.round(corner * 0.7),
  radiusL: corner - 3,                  // BarCard: a card on a panel
  radiusXL: 24,                         // a panel's own corners (plates.js)
};
