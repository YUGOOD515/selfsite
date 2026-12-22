// Skylines for the language menu, cut from four layers of paper each.
import { tinted, wash, grad, roof, color } from './paper.js';
const { sin, cos, PI } = Math;
const rect = (p, x, y, w, h) => p.rect(x, y, w, h);
export const CITY={
 zh:()=>{const W=304,H=128, r = color.rose;return[
  tinted(W,H,p=>{p.arc(66,46,21,0,7)},wash(0,20,0,70,.9,.2),{ink:r,stock:'transparent',edge:false}),
  tinted(W,H,p=>{rect(p,0,84,W,5);rect(p,0,99,W,4);for(let i=0;i<13;i++){const x=i*26-6;p.moveTo(x,99);p.lineTo(x+13,86);p.lineTo(x+26,99);p.lineTo(x+23,99);p.lineTo(x+13,89.5);p.lineTo(x+3,99);p.closePath()}for(const x of[34,112,190,268]){rect(p,x-6,103,12,25)}rect(p,28,62,12,22);rect(p,184,62,12,22)},wash(0,60,0,128,.35,.75),{cell:3}),
  tinted(W,H,p=>{const c=232;for(let i=0;i<5;i++){const y=120-i*19,w=92-i*12;roof(p,c,y-10,w,9,7);rect(p,c-w*.3,y-7,w*.6,10)}p.moveTo(c-3,26);p.lineTo(c,10);p.lineTo(c+3,26);p.closePath();rect(p,c-42,121,84,7)},wash(180,0,280,0,.15,.85),{cell:3.2}),
  tinted(W,H,p=>{p.moveTo(0,128);p.lineTo(0,116);for(let i=0;i<8;i++){const x=i*38;p.quadraticCurveTo(x+9,104,x+19,115);p.quadraticCurveTo(x+29,124,x+38,114)}p.lineTo(W,128);p.closePath();p.moveTo(108,112);p.bezierCurveTo(114,92,146,90,156,108);p.bezierCurveTo(150,102,140,103,134,110);p.lineTo(128,117);p.lineTo(124,110);p.closePath()},wash(0,96,0,128,.2,.8),{ink:r,cell:3})]},
 en:()=>{const W=304,H=128, r = color.rose;return[
  tinted(W,H,p=>{const c=[80,64];p.arc(...c,46,0,7);p.arc(...c,42,0,7);for(let i=0;i<16;i++){const a=i*PI/8;p.moveTo(c[0]+46*cos(a)+3,c[1]+46*sin(a));p.arc(c[0]+46*cos(a),c[1]+46*sin(a),3.4,0,7)}p.moveTo(78,64);p.lineTo(58,128);p.lineTo(62,128);p.lineTo(80,70);p.lineTo(98,128);p.lineTo(102,128);p.lineTo(82,64);p.closePath()},wash(0,0,0,128,.9,.5),{ink:r,cell:2.6}),
  tinted(W,H,p=>{for(const x of[136,206]){rect(p,x,58,20,70);p.moveTo(x-2,58);p.lineTo(x+3,44);p.lineTo(x+10,30);p.lineTo(x+17,44);p.lineTo(x+22,58);p.closePath()}rect(p,156,64,50,4);rect(p,100,104,W-100,6);p.moveTo(100,104);p.quadraticCurveTo(124,100,137,70);p.lineTo(137,76);p.quadraticCurveTo(126,103,110,104);p.closePath();p.moveTo(290,104);p.quadraticCurveTo(242,100,225,70);p.lineTo(225,76);p.quadraticCurveTo(238,103,276,104);p.closePath()},wash(130,0,240,0,.2,.75),{cell:3}),
  tinted(W,H,p=>{const c=262;rect(p,c-10,46,20,82);rect(p,c-13,38,26,26);p.moveTo(c-13,38);p.lineTo(c-7,24);p.lineTo(c-5,14);p.lineTo(c,3);p.lineTo(c+5,14);p.lineTo(c+7,24);p.lineTo(c+13,38);p.closePath();p.moveTo(c+8,51);p.arc(c,51,8,0,7)},wash(246,0,280,0,.15,.9),{cell:2.8}),
  tinted(W,H,p=>{p.moveTo(0,128);p.lineTo(0,117);for(let i=0;i<10;i++){const x=i*30.4;p.quadraticCurveTo(x+8,108,x+15,116);p.quadraticCurveTo(x+22,122,x+30.4,115)}p.lineTo(W,128);p.closePath()},wash(0,104,0,128,.2,.8),{cell:3})]},
 ja:()=>{const W=304,H=128, r = color.rose;return[
  tinted(W,H,p=>p.arc(94,42,25,0,7),wash(0,16,0,70,1,.55),{ink:r,stock:'transparent',edge:false,cell:3.4}),
  tinted(W,H,p=>{p.moveTo(70,128);p.quadraticCurveTo(150,98,180,28);p.quadraticCurveTo(194,22,208,28);p.quadraticCurveTo(238,98,304,122);p.lineTo(304,128);p.closePath()},g=>{g.fillStyle=grad(g,0,52,0,128,.62,.25);g.beginPath();g.moveTo(0,128);g.lineTo(150,70);for(let i=0;i<8;i++)g.lineTo(150+i*12,i%2?52:70);g.lineTo(304,128);g.fill()},{cell:3.6}),
  tinted(W,H,p=>{const c=262;for(let i=0;i<4;i++){const y=122-i*17,w=60-i*8;roof(p,c,y-8,w,7,4);rect(p,c-w*.27,y-6,w*.54,9)}rect(p,c-1.2,36,2.4,22)},wash(230,0,290,0,.2,.9),{cell:2.8}),
  tinted(W,H,p=>{const c=118;p.moveTo(c-42,66);p.quadraticCurveTo(c,75,c+42,66);p.lineTo(c+40,74);p.quadraticCurveTo(c,82,c-40,74);p.closePath();rect(p,c-33,87,66,5);rect(p,c-3,78,6,9);for(const s of[-1,1]){p.moveTo(c+s*22,78);p.lineTo(c+s*29,78);p.lineTo(c+s*32,128);p.lineTo(c+s*24,128);p.closePath()}},wash(0,60,0,128,.95,.6),{ink:r,cell:2.8})]},
 ko:()=>{const W=304,H=128, r = color.rose;return[
  tinted(W,H,p=>{p.moveTo(0,128);p.lineTo(0,100);p.quadraticCurveTo(60,60,122,92);p.quadraticCurveTo(190,36,250,84);p.quadraticCurveTo(284,76,304,90);p.lineTo(304,128);p.closePath()},wash(0,50,0,128,.55,.12),{cell:4}),
  tinted(W,H,p=>{const c=196;rect(p,c-4,36,8,40);rect(p,c-1.2,2,2.4,24);p.moveTo(c-15,26);p.lineTo(c+15,26);p.lineTo(c+11,40);p.lineTo(c-11,40);p.closePath();rect(p,c-8,20,16,6);p.moveTo(c-13,76);p.lineTo(c+13,76);p.lineTo(c+9,70);p.lineTo(c-9,70);p.closePath()},wash(180,0,212,0,.3,1),{ink:r,cell:2.5}),
  tinted(W,H,p=>{roof(p,84,94,136,22,11);rect(p,36,96,96,32);for(let i=0;i<4;i++)rect(p,43+i*22,102,15,22)},wash(20,0,150,0,.3,.9),{cell:3}),
  tinted(W,H,p=>{roof(p,246,108,92,15,8);rect(p,214,110,64,18);for(let i=0;i<3;i++)rect(p,220+i*19,114,13,12)},wash(200,0,300,0,.2,.8),{cell:3})]}
};
