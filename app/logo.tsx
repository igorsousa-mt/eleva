// Logo da Amels, vetorizado (S em duas curvas: amarela em cima, laranja embaixo).
export default function LogoAmels({ size = 34, title = "Amels" }: { size?: number; title?: string }) {
  return (
    <svg viewBox="16 4 70 92" width={size * 0.76} height={size} role="img" aria-label={title}>
      <defs>
        <linearGradient id="amels-y" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFD43B" /><stop offset="1" stopColor="#F7B500" /></linearGradient>
        <linearGradient id="amels-o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F7931E" /><stop offset="1" stopColor="#E9531D" /></linearGradient>
      </defs>
      <path fill="url(#amels-y)" d="M71 11 C46 7 25 17 25 35 C25 49 40 54 57 54 C46 51 38 45 38 36 C38 25 50 15 71 11 Z" />
      <path fill="url(#amels-o)" d="M43 46 C61 47 76 55 76 71 C76 87 56 94 30 90 C50 87 63 81 63 70 C63 59 55 52 43 46 Z" />
    </svg>
  );
}
