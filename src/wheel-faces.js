// Icônes des événements de la roue, partagées par la roue, le blackjack et le menu du casino.
// Faces de la roue : icône du musée, marque courte et nature de l’effet (gain ou perte).
export const wheelFaces = {
  loseWork: { tone: 'loss', icon: 'socle-vide.png', mark: '−1' },
  raiseZonePrice: { tone: 'loss', icon: 'case-verrouillee.png', mark: '+' },
  lowerZonePrice: { tone: 'gain', icon: 'case-verrouillee.png', mark: '−' },
  unlockSetWork: { tone: 'gain', icon: 'oeuvre-musee-malle-f37.png', mark: '+1' },
  freeSpin: { tone: 'gain', icon: 'icone-roue.png', mark: '+1' },
  freeChest: { tone: 'gain', icon: 'coffre-rare-ferme.png', mark: '+1' },
  doubleBalance: { tone: 'gain', icon: 'icone-piece.png', mark: '×2' },
  incomeBoost: { tone: 'gain', icon: 'icone-etoile.png', mark: '×2' },
  incomePenalty: { tone: 'loss', icon: 'icone-etoile.png', mark: '÷2' },
  choosePeriodWork: { tone: 'gain', icon: 'oeuvre-kepler-h7.png', mark: '?' },
  halveBalance: { tone: 'loss', icon: 'icone-piece.png', mark: '÷2' },
  resetBalance: { tone: 'loss', icon: 'icone-piece.png', mark: '0' }
};
export const face = event => wheelFaces[event] ?? { tone: 'gain', icon: 'icone-etoile.png', mark: '' };
