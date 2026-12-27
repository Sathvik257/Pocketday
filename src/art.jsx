import React from 'react'
function Pines({x,y,n,h,fill,step=8}){
 return <g fill={fill}>{Array.from({length:n},(_,i)=>{
 const s=(0.5+Math.abs(Math.sin(i*2.137+1))*0.65)*h/100
 return <use key={i} href="#pine" transform={'translate('+(x+i*step)+' '+(y+Math.sin(i/3)*4)+') scale('+s+')'}/>
 })}</g>
}
export function Landscape(){
 return <svg className="scene" viewBox="0 0 500 224" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
 <defs>
  <linearGradient id="sky" x1=".2" y1="0" x2=".32" y2=".83">
    <stop stopColor="#d8d1ff"/><stop offset=".5" stopColor="#f6d7ef"/><stop offset=".82" stopColor="#ffd4b6"/><stop offset="1" stopColor="#ffe8bc"/>
  </linearGradient>
  <linearGradient id="glow"><stop stopColor="#eee9ff"/><stop offset=".34" stopColor="#eee9ff" stopOpacity=".96"/><stop offset=".76" stopColor="#eee9ff" stopOpacity="0"/></linearGradient>
  <linearGradient id="water" x2=".2" y2="1"><stop stopColor="#ffdaba"/><stop offset=".45" stopColor="#e0c6f6"/><stop offset="1" stopColor="#a595eb"/></linearGradient>
  <path id="pine" d="M0-100L-8-71l4-2-9 21 7-3-13 24 9-3-14 24 21-2V0h6v-12l20 2-14-24 9 3-12-24 8 3-10-21 4 2Z"/>
  <path id="cloud" d="M0 0q10-7 20-5c7-16 24-15 29-7 6-3 13-2 18 6q21 0 26 6Z"/>
  <path id="bird" d="M0 0q6 0 9 5 2-6 8-7" fill="none" stroke="#534283" strokeWidth="1.9" strokeLinecap="round"/>
  <path id="star" d="M0-6Q0 0-5 0Q0 0 0 6Q0 0 5 0Q0 0 0-6" fill="white"/>
 </defs>
 <rect width="500" height="224" fill="url(#sky)"/>
 <circle cx="374" cy="94" r="54" fill="#ffe7c6" opacity=".34"/>
 <circle cx="374" cy="94" r="36" fill="#fffae1"/>
 <g fill="#fff9f8" opacity=".8"><use href="#cloud" transform="translate(246 81) scale(.85)"/><use href="#cloud" transform="translate(407 52) scale(1.18)"/><use href="#cloud" transform="translate(378 98) scale(.54)"/></g>
 <use href="#star" x="396" y="28"/><use href="#star" x="259" y="51"/><use href="#star" x="481" y="76"/>
 <use href="#bird" transform="translate(309 45) rotate(9)"/><use href="#bird" transform="translate(331 55) scale(.69)"/><use href="#bird" transform="translate(336 34) scale(.53)"/>
 <path fill="#c4a1df" d="M82 147L204 98l41 17 23-6 19 5 30-11 25 11 17 10 34-12 35 7 72-29v90H50Z"/>
 <path fill="#b295e2" d="M192 148l72-24 40 6 40 9 42-17 19-10 19-1 37-22 39-35v104H193Z"/>
 <path fill="#9378d5" d="M150 147l67-35 50 15 45 15 71 15H150ZM351 160l50-25 32-8 32-22 35-13v80Z"/>
 <path fill="url(#water)" d="M0 153h500v71H0z"/>
 <path fill="#fff2cd" d="M349 154h61l-46 3h38l-17 3h-42l22-3zM328 164h63l-36 3h-17l12-2zM349 171h47l-22 2zM318 180h47l-26 2zM332 187h48l-25 2z"/>
 <g stroke="#f8e3ff" opacity=".8" strokeLinecap="round"><path d="M295 160h32m-21 12h39m-20 14h-34m52 8h39m-52 10h20m-52-5h17m60-21h23"/></g>
 <Pines x={388} y={158} n={20} step={6} h={23} fill="#8164c1"/>
 <Pines x={428} y={154} n={12} step={7} h={42} fill="#7356bc"/>
 <path fill="#8064c4" d="M500 140L369 161l54 5 77-7Z"/>
 <Pines x={184} y={162} n={18} step={7} h={28} fill="#9270d1"/>
 <path fill="#9270d1" d="M0 150l246-6 90 20-69 6-267 2Z"/>
 <path fill="#644fb5" d="M0 136q94 2 173 21l126 16-77 15L0 192Z"/>
 <Pines x={151} y={175} n={16} step={7} h={45} fill="#644fb5"/>
 <path fill="#483897" d="M500 147q-40 10-67 23c-33 14-49 24-87 32l-72 22h226Z"/>
 <Pines x={475} y={183} n={4} step={13} h={104} fill="#493899"/>
 <use href="#pine" x="464" y="189" transform="translate(134 57) scale(.7)" fill="#5942a5"/>
 <g transform="translate(395 141)">
 <path stroke="#fff4ee" strokeWidth="3" strokeLinecap="round" fill="none" d="M34 4c-10-9 10-11-3-18" opacity=".75"/>
 <path d="M31 12V3h6v10" fill="#493374"/>
 <path fill="#57317d" d="M1 23L14 6h27l12 17v18H1Z"/>
 <path fill="#a6537f" d="M2 23L14 6l14 17v18H2Z"/>
 <path fill="#ec765f" d="M14 5H42L57 24H27Z"/>
 <path fill="none" stroke="#482c75" strokeWidth="3" strokeLinejoin="round" d="M-2 25L14 5l14 20h29"/>
 <path fill="#ffdb7e" d="M11 28h7v13h-7zM34 28h6v6h-6zM44 28h6v6h-6z"/>
 <circle fill="#ffed9c" cx="14" cy="21" r="3"/>
 </g>
 <path d="M500 170q-67 2-116 15l-36 8 54 3 98 8Z" fill="#6144a5"/>
 <g fill="#382982"><use href="#pine" x="483" y="199"/><use href="#pine" transform="translate(457 217) scale(.83)"/><use href="#pine" transform="translate(384 204) scale(.54)"/></g>
 <path fill="#382982" d="M500 175q-50 6-101 19t-113 30h214Z"/>
 <path fill="#5541a5" d="M0 141q154 35 220 49l140 34H0Z"/>
 <Pines x={134} y={208} n={14} h={66} fill="#5541a5"/>
 <rect width="500" height="224" fill="url(#glow)"/>
 </svg>
}
export function Receipt(){
 return <svg width="120" height="92" viewBox="0 0 120 98" aria-hidden="true">
 <ellipse cx="60" cy="90" rx="33" ry="4" fill="#eae6fa"/>
 <g transform="rotate(-9 60 50)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
 <path fill="#cec2ff" stroke="#8e73ef" d="M40 21l40-3q12 0 12 12v10H76v38l-6-5-7 5-8-5-10 5Z"/>
 <path fill="#f1eeff" stroke="#8e73ef" d="M77 18H42q-11 0-11 12v51l8-5 8 5 8-5 8 5 8-5 6 5V27q1-7 6-8Z"/>
 <path stroke="#b19af9" d="M41 31h24M41 38h15"/>
 <path stroke="#6546bb" strokeWidth="4" d="M44 53v3m20-3v3"/>
 <path stroke="#6546bb" fill="none" d="M50 58q4 6 8 0"/>
 <path stroke="#ffacac" d="M39 60h4m22 0h4"/>
 </g>
 <path fill="#ffbf56" d="M14 28q1 8 9 9-8 1-9 10-1-9-10-10 9-1 10-9M100 49q1 11 11 12-10 1-11 11-1-10-11-11 10-1 11-12"/>
 <path stroke="#ad91f4" strokeWidth="3.5" strokeLinecap="round" d="M91 15l5-5m1 13 7-2M13 67l4 3"/>
 </svg>
}
