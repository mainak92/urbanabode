import Image from "next/image";
import Link from "next/link";

export function Header() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Urban Abode home">
        <Image src="/urban-abode-logo.png" alt="" width={58} height={58} priority />
        <span>URBAN ABODE<small>STAY SMART. STAY URBAN.</small></span>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/#stays">Our stays</Link><Link href="/#story">Our story</Link>
        <a href="tel:+917829542647" className="nav-contact">Get in touch <span aria-hidden="true">↗</span></a>
      </nav>
      <Link href="/#book" className="button small">Find your stay <span aria-hidden="true">↗</span></Link>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div><Link href="/" className="footer-brand">URBAN ABODE<span>Stay smart. Stay urban.</span></Link>
        <p>Thoughtful spaces. Memorable stays.<br />Siliguri, West Bengal, India.</p></div>
      <div><p className="eyebrow">LET&apos;S TALK</p><a href="tel:+917829542647">+91 78295 42647</a><br />
        <a href="https://wa.me/917829542647" target="_blank" rel="noopener noreferrer">Chat on WhatsApp ↗</a></div>
      <div><p className="eyebrow">THE DETAILS</p><Link href="/policies">Booking & cancellation</Link><br />
        <Link href="/privacy">Privacy notice</Link></div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Urban Abode</span><span>Made for a little more living.</span></div>
    </footer>
  );
}

export function HouseArt({ variant = "terracotta", hero = false }: { variant?: string; hero?: boolean }) {
  const colors = variant === "sage" ? ["#8e9c87", "#d8d7c2", "#576650"] :
    variant === "sand" ? ["#cbb58c", "#e7deca", "#7e725b"] : ["#ac775c", "#e4cdb7", "#715347"];
  return (
    <svg viewBox="0 0 800 620" role="img" aria-label="Stylised architectural illustration, not a property photograph" className={`house-art ${hero ? "hero-art" : ""}`}>
      <rect width="800" height="620" fill="#dedfd4" />
      <circle cx="610" cy="112" r="65" fill="#eee8d3" />
      <path d="M0 274L158 112 304 278 476 126 650 278 800 138V620H0Z" fill="#bec5b4" />
      <path d="M0 325L226 248 426 323 610 231 800 327V620H0Z" fill="#a1b09a" />
      <path d="M0 418L800 341V620H0Z" fill="#839479" />
      <path d="M126 399L456 318 700 415 359 511Z" fill="#e6dcc5" />
      <path d="M144 405L456 330 681 415 359 490Z" fill="#c4b69a" />
      <path d="M219 241L460 183 622 246 380 307Z" fill={colors[1]} />
      <path d="M219 241L380 307V445L219 380Z" fill={colors[0]} />
      <path d="M380 307L622 246V386L380 445Z" fill={colors[1]} />
      <path d="M212 234L458 172 631 239 384 302Z" fill={colors[2]} />
      <path d="M252 259L341 295V370L252 334Z" fill="#263733" />
      <path d="M261 264L334 294V325L261 294Z" fill="#daa65c" />
      <path d="M296 279V351M251 303L341 339" fill="none" stroke={colors[1]} strokeWidth="5" />
      <path d="M414 316L480 299V397L414 413Z" fill="#293c37" />
      <path d="M496 295L595 270V344L496 369Z" fill="#344a40" />
      <path d="M503 300L587 279V309L503 330Z" fill="#d9aa67" />
      <path d="M545 284V355M496 333L595 309" fill="none" stroke={colors[2]} strokeWidth="5" />
      <path d="M379 310L626 248M379 328L626 266" stroke={colors[2]} strokeWidth="4" />
      <path d="M423 427L494 410 530 424 458 442Z" fill="#eee4d0" />
      <path d="M423 440L458 454 530 436V424L458 442 423 427Z" fill="#b5a68c" />
      <path d="M185 454L320 503 422 477 285 429Z" fill="#ded5bf" />
      <path d="M196 455L320 493 406 475 283 439Z" fill="#7aaba9" />
      <path d="M201 457L319 482 390 474" fill="none" stroke="#b8d5cf" strokeWidth="3" />
      <g fill="#425e48"><ellipse cx="131" cy="338" rx="40" ry="70" /><ellipse cx="680" cy="332" rx="43" ry="78" />
        <ellipse cx="733" cy="404" rx="27" ry="47" /><ellipse cx="92" cy="443" rx="26" ry="42" /></g>
      <g stroke="#344637" strokeWidth="7"><path d="M131 330V431M680 328V429M733 399V458M92 438V485" /></g>
      <g fill="#677c54"><ellipse cx="144" cy="338" rx="22" ry="57" /><ellipse cx="693" cy="319" rx="22" ry="60" /></g>
      <path d="M445 620L405 536 457 500 509 467" fill="none" stroke="#bfb599" strokeWidth="43" />
      <g fill="#3d5440"><ellipse cx="574" cy="458" rx="33" ry="18" /><ellipse cx="621" cy="439" rx="33" ry="18" />
        <ellipse cx="180" cy="504" rx="30" ry="16" /><ellipse cx="142" cy="491" rx="26" ry="14" /></g>
    </svg>
  );
}
