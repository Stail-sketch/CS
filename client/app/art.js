(()=>{

const $=s=>document.getElementById(s),{floor,ceil,round:R,abs,sin,cos,sqrt,PI,min,max,pow}=Math;
const K='#1a1239',D='#102264',B='#194dbe',M='#1289f2',H='#39d5ff',L='#c4fcff',W='#fffcef',Y='#ffcc31',G='#fb841e',P='#ff477d';
const cap=(x,a=0,b=1)=>max(a,min(b,x)),ramp=(a,b,t)=>cap((t-a)/(b-a)),out=x=>1-(1-cap(x))**3,ss=x=>cap(x)**2*(3-2*cap(x)),arc=x=>4*cap(x)*(1-cap(x)),pulse=(t,a,d)=>arc((t-a)/d),rise=(t,a,d)=>out((t-a)/d);
let ctx;
function surface(w=120,h=w){const s=document.createElement('canvas');s.width=w;s.height=h;return s}
const bg=surface(),fg=surface(),cards=surface(360),back=surface(360),pix=surface(120),board=surface(360);
function use(s,clear=true,scale=1){ctx=s.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=false;if(clear)ctx.clearRect(0,0,s.width,s.height)}
function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(R(x),R(y),R(w),R(h))}
function oval(x,y,rx,ry,c){rx=R(rx);ry=R(ry);for(let j=-ry;j<=ry;j++){let w=R(rx*sqrt(max(0,1-(j/(ry+.2))**2)));box(x-w,y+j,2*w+1,1,c)}}
function stroke(x,y,xx,yy,c,w=1){let n=max(abs(xx-x),abs(yy-y),1),s=floor(w/2);for(let i=0;i<=n;i++)box(x+(xx-x)*i/n-s,y+(yy-y)*i/n-s,w,w,c)}
function poly(c,...p){
 const pts=[];for(let i=0;i<p.length;i+=2)pts.push([R(p[i]),R(p[i+1])]);let ys=pts.map(z=>z[1]);
 for(let j=min(...ys);j<max(...ys);j++){let xs=[],b=pts.at(-1);for(let a of pts){if((a[1]>j)!=(b[1]>j))xs.push(b[0]+(a[0]-b[0])*(j-b[1])/(a[1]-b[1]));b=a}xs.sort((a,b)=>a-b);for(let i=0;i<xs.length;i+=2)box(R(xs[i]),j,R(xs[i+1])-R(xs[i]),1,c)}
}
function cut(x,y,w,h,c,n=2){box(x+n,y,w-2*n,h,c);box(x,y+n,w,h-2*n,c);for(let j=1;j<n;j++){box(x+n-j,y+j,w-2*n+j*2,1,c);box(x+n-j,y+h-1-j,w-2*n+j*2,1,c)}}
function shine(x,y,n,c=W){n=R(n);if(n<1)return;box(x-n,y,n*2+1,1,c);box(x,y-n,1,n*2+1,c);if(n>3)box(x-1,y-1,3,3,c);if(n>5)box(x,y,1,1,Y)}
function diamond(x,y,n,c){for(let j=-n;j<=n;j++)box(x-n+abs(j),y+j,1+(n-abs(j))*2,1,c)}
// One bitmap alphabet on the same pixel grid as the wood and actors.
const alphabet={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[7,2,2,2,2,2,7],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 '/':[1,1,2,4,8,16,16],':':[0,3,3,0,3,3,0],'.':[0,0,0,0,0,3,3],
 '+':[0,4,4,31,4,4,0],'−':[0,0,0,31,0,0,0],
 0:[30,51,51,51,51,51,51,51,30],1:[12,28,60,12,12,12,12,12,63],
 2:[30,51,3,3,6,12,24,48,63],3:[62,3,3,3,30,3,3,3,62],
 4:[6,14,30,54,54,63,6,6,6],5:[63,48,48,48,62,3,3,51,30],
 6:[30,48,48,48,62,51,51,51,30],7:[63,3,3,6,6,12,12,24,24],
 8:[30,51,51,51,30,51,51,51,30],9:[30,51,51,51,31,3,3,3,30]
};
function lettering(str,x,y,maxWidth,height,col,spacing=1,weight=0){
 const width=k=>k===' '?2:k==='I'?3:'.:'.includes(k)?2:/[0-9]/.test(k)?6:5;
 const units=[...str].reduce((n,k)=>n+width(k)+spacing,-spacing);
 const sx=min(maxWidth/units,height/7),left=R(x-units*sx/2),top=R(y-height/2);
 let u=0;
 for(const k of str){
  const w=width(k),rows=alphabet[k];
  if(rows)for(let j=0;j<rows.length;j++)for(let i=0;i<w;i++){
   if(!(rows[j]&(1<<(w-1-i))))continue;
   const l=R((u+i)*sx),h=R(j*height/rows.length);
   box(left+l,top+h,R((u+i+1)*sx)-l+weight,R((j+1)*height/rows.length)-h,col)
  }
  u+=w+spacing
 }
}

function crown(x,y,tilt=0){
 function part(a,b,c){poly(c,x-14+a,y-12+b,x-7,y-7+b,x,y-16+b,x+7,y-7+b,x+14-a,y-12+b,x+11-a,y+2-b,x-11+a,y+2-b)}
 part(0,0,K);part(2,3,G);poly(Y,x-11,y-8,x-6,y-4,x,y-12,x+6,y-4,x+11,y-8,x+9,y-2,x-9,y-2);
 box(x-9,y-1,19,2,Y);box(x-8,y-1,11,1,W);diamond(x,y-5,3,K);diamond(x,y-5,2,P);box(x-1,y-6,2,1,W);
 for(let d of [-1,1]){diamond(x+d*13,y-11,2,K);diamond(x+d*13,y-11,1,Y)}
}
const wizard=[
'     ####          ',
'    #mthh##        ',
'   #hmssmhh#       ',
'   #s# #shhm#      ',
'   ## #mhhtmm#     ',
'     #mhhmmmmm#    ',
'    #hhmmshthmm#   ',
'   #thmsd#twt#sm#  ',
'  #hmms##.mtm.##m# ',
' #hhms#........#ms#',
' #mms#..EE...EE.#d#',
' #sms#..ye...ey.#d#',
'  #sm#..ee...ee.#d#',
'   #sm##......##s# ',
'  #hmmmhtttttthms# ',
' #hmsssmggwwggmsm# ',
' #sm#msmmgttgmssm# ',
'  ##hmsmmmgmmsms#  ',
'  #hmssmmsgmsmsmm# ',
' #hmssdmsdgmdsmsm# ',
' #htthmmmsgmsmhht# ',
'#mmmhtthmmgmmthmms#',
' ##sssmmhtttmmsss# ',
'   ##############  '];
const scene120=surface(),temp120=surface(),sky120=surface(),hand120=surface();
const ink='#10102a',coal='#17152d',ash='#292847',blue='#222e56',honey='#ffcb77',ivory='#fff0bd';
const colour={'#':'#0c1026','.':'#191431',d:'#122953',s:'#145796',m:'#079ae6',h:'#34dcff',t:'#a1f6ff',w:'#fff7d4',y:'#ffcf66',g:'#b76b30',E:'#fffeed',e:'#ffab42'};
function blit(rows,x,y,unit,pal=colour,mirror=false){
 for(let j=0;j<rows.length;j++)for(let a=0;a<rows[j].length;a++){
 const col=pal[rows[j][a]];if(col)box(x+(mirror?rows[j].length-a-1:a)*unit,y+j*unit,unit,unit,col)
 }
}
const knight=[
'       ######      ',
'     ##mhhhtm##    ',
'    #mhttthmhhm#   ',
'   #mhhhmhhhmhmm#  ',
'  #mhhmmmmmmhhmms# ',
'  #hhmmmsdttdsmmms#',
' #hmmsd##dhtd###ms#',
' #mms##....#....#s#',
' #msd#..EE...EE.#d#',
' #msd#..ye...ey.#d#',
' #sms#..ee...ee.#d#',
'  #sm##........#d# ',
'   #smm########ms# ',
'  #hhhtthmmmmhhtm# ',
' #hmmmsmmhtthmmss# ',
' #msd#msmmggmmms#  ',
' #sd#hmssdggssmm#  ',
'  ##hmmsddssdsmm#  ',
'   #msdsmmtmmsdd#  ',
'    ###dd###dd##   '];
let wood;
function slate(){
 if(wood)return wood;

 let s=surface(360,180);use(s,true,3);
 const dark='#171728',rim='#532e3b',brass='#f1ad5b',chalk='#fff0c2';
 cut(3,0,114,59,ink,3);cut(5,2,110,55,rim,2);box(6,2,108,52,'#9c5740');box(6,2,108,1,'#ffca7d');box(7,3,106,1,'#d97a42');
 box(6,54,108,1,'#ce7748');box(8,56,104,1,'#6b3841');
 for(let y of [5,18,32,44])for(let x of [5,112]){box(x,y,3,7,'#844337');box(x,y+3,2,4,'#c27542')}
 cut(8,5,104,48,dark,1);box(9,6,102,45,'#25243b');
 box(9,6,102,2,'#1f1e35');box(9,33,102,18,'#201f34');
 box(13,32,94,1,'#524055');box(13,33,94,1,dark);
 for(let x of [6,110])for(let y of [4,50]){box(x-1,y-1,6,5,rim);box(x,y,4,3,brass);box(x+1,y,2,1,ivory);box(x+1,y+1,2,1,'#8b4940')}
 return wood=s
}
const tiers={MASTER:'M',GRANDMASTER:'GM',CHALLENGER:'CH',GOLD:'GOLD',PLATINUM:'PLAT',DIAMOND:'DIA',IRON:'IRON',BRONZE:'BRZ',SILVER:'SIL',EMERALD:'EME'};
function paintScore(c){
 const score=c.score.toFixed(2);
 lettering('CS/MIN',95,102,79,22,'#ffd68e',1.6,1);
 lettering(score,197,104,94,36,ink,1.6);
 lettering(score,197,101,94,36,'#fff3cb',1.6)
}
function comparison(c){
 const ref=c.ref,avg=c.avg.toFixed(2),diff=(c.diff>0?'+':c.diff<0?'−':'')+Math.abs(c.diff).toFixed(2);
 const tone=c.diff>0?'#88edb9':c.diff<0?'#ffa084':ivory;
 if(ref.kind==='target'||ref.kind==='self'){
  lettering(ref.kind==='target'?'GOAL':'MY AVG',87,147,60,16,honey);
  lettering(avg,147,147,49,18,ivory)
 }else{
  const name=[ref.kind,tiers[ref.tier],ref.role].filter(Boolean).join(' ');
  lettering(name,114,139,115,12,honey);
  lettering(avg,114,155,60,14,ivory)
 }
 box(178,135,2,24,'#574050');
 lettering(diff,215,147,62,20,tone,1.3)

}

// All movement is on a 300px pixel grid.
const floorY=62, length=84, sheet=surface(300);
const glyph=Object.assign({},colour,{a:'#fff4b9',r:'#f6534a',o:'#f6a030'});
const littleCrown=['       #       ',' #    #a#    # ','#a#  #aaa#  #a#','#oo##oowo##oo# '.padEnd(15),' #oaaaoaoaaao# ',' #ooroooooroo# ',' #aaaaaraaaaa# ','  ###########  '];
function flagAt(x,y,d,f){
 let tip=x+d*R(2+3*sin(f*.61));
 stroke(x,y+4,tip,y-25,ink,3);stroke(x,y+4,tip,y-25,'#ffc36b');
 for(let a=1;a<18;a++){
  let h=y-23+R(1.45*sin(a*.4-f*.81)),w=a<13?12:12-(a-12)*2;
  box(tip+a*d,h,1,w,ink);if(a>=17)break;box(tip+a*d,h+1,1,w-2,'#145796');box(tip+a*d,h+1,1,1,L);if(w>5)box(tip+a*d,h+2,1,w-5,M)
 }
 diamond(tip,y-25,2,ink);diamond(tip,y-25,1,Y);diamond(tip+d*7,y-17+R(sin(2.8-f*.81)),3,W);diamond(tip+d*7,y-17+R(sin(2.8-f*.81)),1,Y)
}
function little(x,y,kind,f,opts={}){
 let {face=1,up=0,run=0,wide=0,flag=0,king=0,blink=0,lean=0,duck=0}=opts;
 x=R(x);y=R(y);
 let isMage=kind===0,p=isMage?wizard:knight;
 const walk=R(run*2.5*sin(f*1.5)),top=y-24+R(duck);
 if(!isMage)for(let d of [-1,1]){
  let l=x+4*d+walk*d,h=y-5-(walk*d>0?2:0);
  cut(l-4,h,8,5,ink,1);box(l-3,h+1,6,2,'#556581');box(l-3,h+1,4,1,'#b9e0e0')
 }
 let kx=x-9;
 for(let j=0;j<p.length;j++){
  let offset=R((1-j/p.length)*lean);
  if(j<4&&isMage)offset+=R(sin(f*.8)*(4-j)*.4);
  let row=p[j];
  if(blink)row=row.replace(/[Eey]/g,'.');
  blit([row],kx+offset,top+j,1,opts.pal||colour,face<0)
 }
 if(blink){
  let yy=top+(isMage?11:9);
  for(let d of [-1,1]){
   let xx=x+face+R(lean*.5)+d*3;box(xx-2,yy,4,1,ivory);box(xx-1,yy-1,2,1,ivory)
  }
 }
 if(king)blit(littleCrown,x-7+R(lean),top-6,1,glyph);
 for(let d of [-1,1]){
  let raised=cap(up+(run?.28*d*walk:0)+(d>0?wide:0)),mx=x+d*R(8+3*raised),my=top+R(18-12*raised);
  if(flag===d){my=top+13;mx=x+d*10;flagAt(mx,my,d,f)}
  stroke(x+6*d,top+16,mx,my,ink,5);stroke(x+6*d,top+16,mx,my,colour.s,3);
  cut(mx-3,my-3,7,7,ink,2);cut(mx-2,my-2,5,5,colour.s,1);box(mx-2,my-1,4,2,colour.m);box(mx-1,my-2,3,2,H);box(mx-1,my-2,2,1,L);
 }
}
function sparks(x,y,t,count=8,size=23){
 if(t<0||t>=10)return;
 for(let i=0;i<count;i++){
  let a=PI*(.09+.82*i/(count-1)),u=t/10,d=(.25+out(u)*.78)*size*(1-(i%2)*.25);
  let X=x+cos(a)*d,Y0=y-sin(a)*d+10*u*u;
  shine(X,Y0,R(2.4*sin(PI*u)),[Y,W,L][i%3])
 }
}
function paper(x,y,t,d,amount){
 for(let i=0;i<amount;i++){
  let a=(t-i%3)/(16+i%8);
  if(a<0||a>=1)continue;
  let px=x+d*(5+((i*61)%103))*a+sin(a*15+i)*2,py=y-(20+i*47%41)*arc(a)+a*19;
  let w=sin(a*19+i)>0?3:1;box(px,py,w,4-w,[Y,'#fb7756',H,W,'#80efb3'][i%5])
 }
}
function poof(x,y,f,d){
 if(f<0||f>5)return;
 for(let j=0;j<3;j++){
  const r=R((3-j*.5)*(1-f/6));if(r)oval(x+(f*2+j*3)*d,y-j-f*j*.7,r,r,'#f9e3ac')
 }
}
function mark(x,y,t){
 if(t<0||t>7)return;
 y-=R(pulse(t,0,7)*4);
 cut(x-3,y-2,7,14,ink,2);box(x-1,y,3,6,Y);box(x-1,y+8,3,2,W);
}

// 300px square. Keep the sign and every figure on a single pixel grid.
const base=floorY+117;
function palm(x,y){
 cut(x-4,y-3,9,7,ink,2);cut(x-3,y-2,7,5,colour.s,1);
 box(x-3,y-1,6,2,M);box(x-2,y-2,4,2,H);box(x-2,y-2,2,1,L);
}
function coin(x,y,f){
 let w=[5,4,2,1,2,4][f%6];
 oval(x,y,w+1,7,ink);oval(x,y,w,6,G);oval(x,y-1,w,5,Y);
 if(w>=4){oval(x,y,3,4,'#d58126');box(x-1,y-3,2,6,Y);box(x-2,y-5,4,1,W)}
 else box(x,y-4,1,8,ivory);
}

const sets=[
 ['ふちから万歳','平均超え',72],['ハートのお礼','平均超え',69],['順番にひょこっ','平均超え',76],
 ['あと1匹！','あと1 CS',64],['ぽろぽろ涙','平均未満',52],['しょんぼり','平均未満',60],
 ['ハイタッチ','同点',65],['逆転ダッシュ','逆転',68],['金貨ざくざく','大幅リード',85],
 ['王冠をどうぞ','3回連続',73],['総出でお祝い','5回連続',79],['金色の珍客','レア',71]
];
const both=[-1,1],goldPal={...colour,m:'#f49322',h:'#ffdb51',t:'#fffccc',s:'#a05020',d:'#5c2e30',e:'#47fff2',y:'#ffffff'};
function heart(x,y,f){
 if(f<=0||f>=15)return;
 let r=f<3||f>=13?1:2;
 blit([' ##  ## ','#rr##rr#','#rwarrr#','#rrrrrr#',' #rrrr# ','  #rr#  ','   ##   '],x-4*r,y-3*r-R(f*.6),r,{...glyph,r:'#ff5383',a:'#ffa4ab'})
}
function act(i,t){
 const hands=[];
 function grip(x,y){hands.push([x,y])}
 function cheer(d,f,offset,kind=0,life=32,opt={}){
  if(f<0||f>=life)return;
  let a=out(f/5)-ss((f-life+5)/5),wave=.5+.49*sin(f*1.3);
  let x=R(150+d*(offset+4*sin(f*.5))),y=base+R(28*a-3*wave);
  little(x,y,kind,f,{face:-d,up:wave,lean:d*2,blink:wave>.93,...opt});
  return {x,y}
 }

 function hang(x,f,opt={}){
  let life=opt.life||30;if(f<0||f>=life)return;
  let a=out(f/5)-ss((f-life+5)/5),dx=R((opt.sway??4)*sin(f*.56)),y=base+R(a*(opt.height??27))-1;
  for(let d of both){
   if(f>0&&f<life-1)grip(x+d*10,base);
   let arm=(c,w)=>stroke(x+10*d,base-2,x+dx+d*7,y-9,c,w);
   arm(ink,6);arm(colour.s,4);arm(M,2)
  }
  little(x+dx,y,opt.kind??1,f,{face:dx>=0?1:-1,up:1,blink:f%11<3,lean:-dx*.65,run:.85,...opt});
 }
 function stars(x,y,f){
  for(let d of both)shine(x+d*23,y+sin(f*.5)*3,R(4*pulse(f,d<0?3:6,9)+3*pulse(f,d<0?15:18,7)),d===1?W:Y)
 }
 if(i===0){
 for(let d of both)cheer(d,t-(d>0?2:0),91);
  for(let j=-1;j<=1;j++)hang(150+j*49,t-3-abs(j)*3,{kind:j?1:0,life:29});
  stars(150,base+15,t-3)
 }else if(i===1){
  for(let d of both){
   let u=t-(d>0?4:0);heart(150+d*34,base+20,u-5);
   heart(150+d*52,base+21,u-14)
  }
  hang(150,t,{kind:0,sway:2,blink:t>7&&t<24,life:34});
  for(let d of both)shine(150+d*69,base+14,3*pulse(t,16,11),Y)
 }else if(i===2){
  for(let j=0;j<5;j++){
   let f=t-j*3;
   hang(70+40*j,f,{life:23,sway:2,kind:j%2,blink:f<10,height:26-6*pulse(f,9,7)});
   if(f>2&&f<11)shine(88+j*40,base+10,4*pulse(f,2,9),Y)
  }
 }else if(i===3){
  let k=out(t/4)-ss((t-7)/3)+out((t-11)/3)-ss((t-27)/5);
  let x=181+R(32*k),y=base+R(27*k);
  little(x,y,0,t,{face:-1,lean:3,up:t>12?.9:0,blink:t===6||t===20});
  if(k>.25){grip(x-10,base);grip(x+10,base)}
  mark(x-26,base+11,t-12);mark(x-36,base+9,t-15)

 }else if(i===4){
  for(let d of both){
  let u=t-(d===1?2:0),p=cheer(d,u,38,0,33,{up:0,blink:false});
   if(!p||u<4||u>=28)continue;
   for(let j of both){
    let x=p.x+3*j,y=p.y-11;
    let h=R(3+6*abs(sin(.9*u+j)));
    box(x-1,y,3,h,colour.s);box(x,y,2,h,H);box(x,y,1,h-1,L);
    for(let n=0;n<2;n++){
     let a=(u*4+16*n+8*(j+1))%5;
     oval(x+R(a*.09*j),y+4+a,2,3,M);box(x+R(a*.09*j),y+3+a,2,2,L)
    }
   }
  }
 }else if(i===5){
  for(let d of both){
   let f=t-(d>0?3:0);
   let ph=ss((f-6)/9),y=base+26*min(out(f/5),1-ss((f-24)/7));
   let x=150+d*22;
   little(x,y,0,t,{face:-d,up:1-ph,lean:-d*4*ph,duck:2*ph,blink:ph===1});
   if(f>5&&f<25){
    for(let z=0;z<3;z++)box(x+d*(13+4*z),base+4,2,R((12-3*z)*ph),['#b6b0ff','#8880dd','#6655b0'][z])
   }
  }
 }else if(i===6){
  let hit=pulse(t,10,6)+pulse(t,19,6);
  for(let d of both){
   let k=out(t/10)-ss((t-24)/9);
   let x=150+d*(90-70*k-6*hit),y=base+27*min(out(t/4),1-ss((t-29)/5));
   little(x,y,1,t,{face:-d,run:k<1?1:0,up:hit,blink:hit>.6,lean:-d*2});
   if(hit>.6)palm(150+d*3,base+12)
  }
  shine(150,base+9,6*(pulse(t,12,5)+pulse(t,21,5)),Y)
 }else if(i===7){
  for(let d of both){
   let f=t-(d>0?3:0);
   if(f<0||f>=31)continue;
   let boost=ss((f-5)/11),x=150+d*(21+73*boost),y=base+28*(out(f/4)-ss((f-26)/5))-5*pulse(f,5,16);
   for(let k=-1;k<=1;k++){
    let w=R((k?16:30)*pulse(f,5,16));
    box(x-d*12-(d>0?w:0),y-9+k*4,w,3,k?'#fb6c40':'#ffce50')
   }
   little(x,y,0,f,{face:d,run:1,up:boost,lean:3*d,blink:f>12&&f<20});
   shine(x-d*19,base+9,5*pulse(f,16,12),Y)

  }
 }else if(i===8){
  for(let j=0;j<5;j++){
   const f=t-2*j,x=150+(j-2)*33;
   if(f>=1&&f<18){
    let v=out(f/5)-ss((f-14)/4);
    coin(x,base+R(v*21)-6+2*sin(f*.8),f)
   }
   if(f>=15)shine(x,base+12,5*pulse(f,15,8),Y)
  }
  for(let d of both)cheer(d,t,91,1,34)
 }else if(i===9){
  let y=base+29*(out(t/5)-ss((t-27)/6));
  little(150,y,0,t,{up:cap((t-9)/4),blink:t>12&&t<18,lean:sin(t*.6),king:t>=11});
  if(t<11)blit(littleCrown,143,base+R(16*(1-ss(t/11)))+1,1,glyph);
  for(let d of both)hang(150+d*55,t-4,{life:29,kind:1,sway:5});
  stars(150,base+15,t-4);
 }else if(i===10){
  for(let d of both){
   for(let j=0;j<2;j++)cheer(d,t-j*3,65+26*j,j,32);
   shine(150+85*d,base+13,4*pulse(t,9,11),Y)
  }
  for(let j=-1;j<=1;j++)hang(150+j*34,t-4-2*abs(j),{life:29,kind:abs(j)});
  for(let j=0;j<30;j++){
   let f=t-5-j%7;
   if(f>=0&&f<20)box(54+j*6.6+3*sin(f*.45+j),base-2+1.38*f,f%4<2?3:2,3,[Y,H,W,P][j%4])
  }
 }else{
  // The visiting gold mage slips across the lower rail, pursued by the two guards.
  for(let j=0;j<3;j++){
   let f=t-4*j;
   if(f<0||f>=28)continue;
   let x=52+196*ss(f/27),y=base+27*(out(f/5)-ss((f-22)/5))-3*abs(sin(f*1.5));
   little(x,y,j?1:0,f,{pal:j?colour:goldPal,run:1,face:1,lean:2,up:j?.3:1});
   if(!j&&f>5&&f<24)shine(x-17,y-12,3+sin(f),Y)
  }
 }
 return ()=>{for(let p of hands)palm(...p)}
}
sets.push(
 ['お祝い太鼓','平均超え',71],['大物を一本釣り','平均超え',74],['爆走トロッコ','平均超え',69],
 ['バナナでつるっ','あと1 CS',64],['ふたりで雨宿り','平均未満',56],['居眠り当番','平均未満',60],
 ['天秤ゆらゆら','同点',65],['ワープで追い越し','逆転',68],['お宝大放出','大幅リード',85],
 ['星のお手玉','3回連続',73],['祝賀列車','5回連続',79],['宇宙人のお迎え','レア',71],
 ['シャボン玉','平均超え',70],['花道をどうぞ','平均超え',74],['ギターソロ','平均超え',69],
 ['落とした金貨','あと1 CS',64],['雷にご用心','平均未満',52],['白旗降参','平均未満',59],
 ['綱引き勝負','同点',65],['魔法の塗り替え','逆転',69],['スロット大当たり','大幅リード',89],
 ['三段ロケット','3回連続',73],['龍のお祭り','5回連続',79],['宝箱に追われる','レア',71]
);
const scarlet={...colour,m:'#ee3b4c',h:'#ff736a',t:'#ffd6a8',s:'#921a45',d:'#4e1633'},violet={...colour,m:'#995cfc',h:'#cb9cff',t:'#ffdcff',s:'#5d35ab',d:'#402562'};
function extra(i,t){
 const b=base,m=150,h=b+14,sides=[-1,1],gate=out(t/4)-ss((t-30)/5),lift=R((1-gate)*30);
 const gl='#fa9838',lemon='#ffe473',wine='#9e3044',ruby='#f54157',mint='#56f2b4',green='#0c947e',grey='#596483',ice='#bfcfea',lilac='#c5a2fd';
 const dude=(x,k=0,d=1,opt={},y=27)=>little(x,b+y-lift,k,t,{face:d,lean:sin(t*.5)*1.5,...opt});
 function line(x,y,X,Y,c,w=1){stroke(x,y,X,Y,ink,w+2);stroke(x,y,X,Y,c,w)}
 function note(x,y,c){oval(x,y,3,2,c);box(x+2,y-9,2,10,c);box(x+3,y-9,4,3,c)}
 function disc(x,y,r,c,a){oval(x,y,r+1,r+1,ink);oval(x,y,r,r,c);if(r>2)oval(x,y-1,r-2,r-2,a||W)}
 function twirl(x,y,u,c=Y){if(u<0||u>9)return;for(let z=0;z<7;z++){let a=z*2*PI/7,r=2+out(u/9)*11;shine(x+cos(a)*r,y+sin(a)*r,2.5*pulse(u,0,9),z%2?W:c)}}
 function speed(x,y,d=1){for(let n=0;n<3;n++){let u=(t+2*n)%6;box(x-d*(8+u*2),y+4*n,8-u,1,n===1?Y:L)}}
 function chest(x,y,open,bite=false){
  let u=R(open*8);
  cut(x-14,y-12,29,13,ink,2);box(x-12,y-10,25,9,wine);box(x-10,y-8,21,5,'#c85b38');box(x-12,y-11,25,4,ink);
  cut(x-14,y-14-u,29,7,ink,2);cut(x-12,y-13-u,25,4,gl,1);box(x-10,y-12-u,21,3,ruby);
  for(let d of sides){box(x+9*d-1,y-9,3,8,gl);box(x+9*d-1,y-u-13,3,5,lemon)}
  if(bite){box(x-12,y-10-u,25,u+2,'#411738');for(let n=-2;n<=2;n++)poly(W,x+4*n-2,y-9-u,x+4*n+2,y-9-u,x+4*n,y-5-u);
   for(let d of sides)box(x+6*d-1,y-13-u,3,3,lemon)
  }else{box(x-3,y-9,7,6,Y);box(x-1,y-8,3,4,ink)}
 }
 function ribbon(x,y,d,c){line(x,y+7,x,y-11,ice,1);diamond(x,y-12,2,Y);for(let j=0;j<13;j++){
  let yy=R(y-10+sin(t*.8+j*.4));box(x+d*(j+1),yy,1,9,ink);box(x+d*(j+1),yy+1,1,6,c)
 }}
 function tilt(x,y,k,a,d,opt={}){
  ctx.save();ctx.translate(R(x),R(y));ctx.rotate(a);little(0,12,k,t,{face:d,...opt});ctx.restore()
 }
 function wheel(x,y){disc(x,y,4,grey,ice);diamond(x,y,1,ink);box(x+2*cos(t),y+2*sin(t),1,1,W)}

 function star(x,y){poly(ink,x,y-8,x+3,y-3,x+8,y-3,x+5,y+1,x+6,y+7,x,y+4,x-6,y+7,x-5,y+1,x-8,y-3,x-3,y-3);poly(Y,x,y-6,x+2,y-2,x+6,y-2,x+3,y+1,x+4,y+5,x,y+3,x-4,y+5,x-3,y+1,x-6,y-2,x-2,y-2);box(x-2,y-1,2,2,W)}
 // Every skit leaves the rail empty on the first and last frame.
 if(t===0||t===35)return;
 if(i===12){
  let y=b+26-lift;
  for(let d of sides){
   let beat=(t+(d===1?4:0))%8,a=arc(beat/8);
   dude(m+34*d,1,-d,{up:1-a,duck:a*2,blink:a>.88});
   line(m+d*25,y-12,m+d*(23-a*12),y-23+9*a,honey,2);
   if(t>4&&t<29)note(m+54*d,h+4-arc(beat/8)*7,d>0?mint:P)
  }
  let hit=R(abs(sin(t*PI/4))*2);
  cut(m-16,y-16+hit,33,17-hit,ink,3);box(m-14,y-12+hit,29,10-hit,ruby);box(m-14,y-5,29,3,wine);
  for(let n=-2;n<=2;n++)diamond(m+6*n,y-7,1,lemon);
  oval(m,y-14+hit,15,4,ink);oval(m,y-15+hit,14,3,ivory);
  if(t>4&&t<29)shine(m+(t%8<4?11:-11),y-18,4*pulse(t%4,0,4),Y)
 }else if(i===13){
  let u=ss((t-9)/10),v=pulse(t,10,10),x=108,y=b+26-lift;
  dude(x,0,1,{lean:3-6*u,blink:v>.5,up:u});
  let tip=143-16*u,py=y-19-4*u;
  line(x+8,y-6,tip,py,honey,2);
  let X=204-50*u,Y0=y-5-12*v-7*u;
  stroke(tip,py,X,Y0,W);
  for(let j=0;j<8;j++)box(166+j*7,y-1+sin(t+j),6,2,j%2?M:H);
  poly(gl,X+7,Y0,X+17,Y0-7,X+17,Y0+7);oval(X,Y0,12,7,ink);oval(X,Y0,11,6,G);oval(X,Y0-1,10,4,Y);oval(X-5,Y0-1,3,3,W);box(X-7,Y0-2,3,3,ink);box(X+1,Y0-4,5,2,ivory);
  if(t>16)twirl(181,h,t-16)
 }else if(i===14){
  let x=62+176*ss(t/35),y=b+26-lift-R(2*pulse(t,14,7));
  box(40,b+27-lift,220,1,grey);
  for(let j=0;j<2;j++)little(x-11+j*22,y-2,j,t,{up:1,lean:-3,blink:j===0});
  for(let d of sides)wheel(x+15*d,y-2);
  cut(x-24,y-10,48,9,ink,2);box(x-22,y-8,44,5,grey);box(x-22,y-9,44,2,ice);
  for(let n=-2;n<=2;n++)diamond(x+n*9,y-5,1,Y);
  if(x>82)speed(x-24,y-15)
 }else if(i===15){
  let v=ss((t-12)/6),x=65+87*out(t/15)+41*ss((t-12)/12);
  let X=157+63*ss((t-12)/8),y=b+25-lift-12*pulse(t,12,9);
  for(let d of sides)line(X,y-5,X+8*d,y,Y,2);
  box(X-1,y-9,3,6,Y);
  tilt(x,h-lift-2*pulse(t,11,8),1,-v*PI/2,1,{run:1-v,up:v,blink:v>.5});
  if(t>17&&t<30)for(let j=0;j<3;j++)shine(x+19+sin(j*2+t*.6)*9,b+7+cos(j*2+t*.6)*3,2,Y)
 }else if(i===16){
  let y=b+28-lift;
  for(let n=0;n<19;n++){let xx=73+(n*43%151),yy=y-26+(t*4+n*13)%22;
   if(abs(xx-m)>29)stroke(xx,yy,xx-2,yy+4,n%2?H:B,1)}
  for(let d of sides){little(m+d*(12+20*(1-out(t/11))),y,1,t,{face:-d,lean:-d*3,blink:t%8<2});oval(m+d*46,y-1,12,1,M)}
  line(m,y-18,m,y-4,ice,1);
  for(let j=-31;j<=31;j++){let a=sqrt(1-(j/31)**2);box(m+j,y-17-a*11,1,1+R(a*11),abs(j)<14?P:ruby)}
  for(let j=-1;j<=1;j++)oval(m+20*j,y-17,10,2,j?wine:'#ff8585')
 }else if(i===17){
  let y=h+3-lift;
  tilt(135,y,0,-PI/2,-1,{blink:true});cut(111,y,48,9,ink,3);cut(114,y+1,43,6,'#9267df',2);box(120,y+1,31,2,lilac);
  for(let j=0;j<3;j++){
   let a=(t+4*j)%14,x=157+a*2,y0=y-2-a*.7;
   if(a<12){box(x,y0,7,2,L);box(x,y0+6,7,2,L);stroke(x+6,y0+1,x,y0+6,L,2)}
  }
 }else if(i===18){
  let a=R(5*sin(t*.5)*(1-ss((t-12)/10))),y=h-lift;
  poly(gl,150,y-4,141,y+13,159,y+13);line(100,y-a,200,y+a,lemon,2);diamond(m,y,4,Y);
  for(let d of sides){
   let x=m+d*50;line(x,y+a*d,x+10*d,y+a*d+5,ice);line(x,y+a*d,x-10*d,y+a*d+5,ice);
   box(x-13,y+a*d+5,27,3,G);
   little(m+d*78,b+26-lift,1,t,{face:-d,up:.5-d*a/12})
  }
  if(t>19){box(145,y-8,11,2,mint);box(145,y-4,11,2,mint)}
 }else if(i===19){
  let y=h-lift;
  for(let d of sides){let x=m+d*43;oval(x,y,7,14,ink);oval(x,y,5,13,d<0?H:lilac);oval(x,y,3,10,coal)}
  dude(98+100*ss(t/35),1,1,{pal:scarlet,run:1});
  if(t<13||t>15){
   let x=t<13?52+55*ss(t/13):193+53*ss((t-15)/16);
   ctx.save();ctx.beginPath();ctx.rect(t<13?20:193,base,t<13?87:75,29);ctx.clip();dude(x,0,1,{run:1,lean:3});ctx.restore()
  }
  twirl(194,h,t-14,lilac)
 }else if(i===20){
  let y=b+27-lift;chest(m,y,out((t-6)/4));
  for(let d of sides){
   dude(m+d*85,0,-d,{up:out((t-7)/4),blink:t>12});
   for(let j=0;j<3;j++){let f=t-j*4-7;if(f>=0&&f<15)coin(m+d*(8+4*f),y-8-11*arc(f/15),f)}
   twirl(m+d*63,h,t-21)
  }
 }else if(i===21){
  dude(m,0,1,{up:.7+.3*sin(t*.8),blink:t%10<2});
  for(let j=0;j<3;j++){let a=t*.33+j*2*PI/3;star(m+R(53*cos(a)),h+R(6*sin(a))-lift)}
 }else if(i===22){
  let q=ss(t/35),x=127+96*q,y=b+26-lift;
  for(let j=2;j>=0;j--){
   let X=x-36*j;
   little(X,y-4,1,t,{up:.7+.3*sin(t+j),pal:[colour,violet,goldPal][j]});
   cut(X-18,y-12,36,10,ink,2);box(X-16,y-10,32,6,[ruby,M,green][j]);box(X-16,y-10,32,2,lemon);
   for(let d of sides)wheel(X+d*10,y-2)
  }
  cut(x+14,y-14,17,12,ink,2);box(x+16,y-12,13,8,wine);box(x+19,y-20,6,9,grey);box(x+17,y-22,10,3,ice);
  for(let j=0;j<4;j++)oval(x+21-j*7,y-25+sin(j+t),2+j,2,ivory)
 }else if(i===23){
  let a=ss((t-11)/10),x=m+R(53*ss((t-22)/10)),y=b+8+R(2*sin(t*.5))-lift;
  if(t>=6&&t<23){
   poly('#377992',x-3,y,x+3,y,x+16,y+20,x-16,y+20);
   for(let j=0;j<3;j++)box(x-8,y+5+(72-t*2+j*5)%15,17,1,L)
  }
  if(t<22)little(x,b+29-R(26*a)-lift,0,t,{up:1,blink:a>.3});
  oval(x,y-3,7,7,H);oval(x,y-4,5,4,L);oval(x,y,12,5,ink);oval(x,y,11,3,lilac);
  for(let j=-1;j<=1;j++)diamond(x+j*6,y,1,(t+j)%2?Y:P);
  dude(85,1,1,{up:1});mark(105,b+10,t-15)

 }

 else if(i===24){
  dude(77,0,1,{up:.8});

  for(let j=0;j<4;j++){
   let f=t-j*5-1;if(f<0||f>18)continue;
   let x=94+f*8,y=h-lift+R(5*sin(f*.4+j)),r=R((5+j)*out(f/4));
   if(f<16){
    oval(x,y,r,r,j%2?lilac:H);oval(x,y,r-1,r-1,coal);
    box(x-r+2,y-2,2,3,W);box(x-r+3,y-4,3,2,L);box(x+1,y+r-2,2,1,P)
   }else shine(x,y,4,Y)
  }
  for(let j=0;j<4;j++){
   let f=t-2-j*4;if(f<0||f>17)continue;
   let x=243-f*8,y=h-lift+R(5*sin(f*.4+j+3));
   oval(x,y,9,9,H);oval(x,y,8,8,'#495195');
   heart(x,y+4,7);diamond(x-4,y-5,1,W)
  }
 }else if(i===25){
  let y=b+27-lift,w=R(75*out(t/11));
  box(m-w,y-4,w*2,5,wine);box(m-w,y-3,w*2,2,ruby);box(m-w,y,w*2,1,lemon);
  for(let d of sides){
   dude(m+d*(21+w),1,-d,{run:t<10?1:0,up:1});
   let x=m+d*w;disc(x,y-3,3,gl,ruby);
   for(let j=1;j<4;j++){let u=t-6-j*2;if(u>0)shine(m+d*j*24,h+4*sin(j+t*.6),R(4*pulse(u,1,10)),Y)}
  }
  if(t>=6)dude(m,0,1,{king:true,up:1,blink:true},27*out((t-6)/5))
 }else if(i===26){
  let y=b+25-lift,x=m+R(sin(t*.65)*4);
  little(x,y,0,t,{lean:3*sin(t*.65),blink:true});
  let tip=y-17+4*sin(t*.72);line(x+1,y-5,x+26,tip,gl,3);
  disc(x-4,y-5,6,wine,ruby);disc(x+2,y-7,5,wine,P);disc(x,y-6,2,ink,ivory);
  palm(x+2,y-7+R(2*sin(t*1.7)));
  for(let d of sides){
   let X=m+d*71;cut(X-10,y-21,21,24,ink,1);box(X-8,y-19,17,20,grey);disc(X,y-10,6+R(sin(t*1.4)),coal,lilac);
   note(m+d*44,y-7-6*abs(sin(t*.5+d)),d>0?mint:P);
   for(let j=0;j<3;j++)box(X+d*(12+j*4),y-10-abs(sin(t+j))*6,2,4+9*abs(sin(t+j)),[P,Y,H][j])
  }
 }else if(i===27){
  const x=m+R(28*sin(t*.2)),y=b+2-lift;
  dude(84,1,1,{up:1,lean:3});
  let a=ss((t-5)/12),gap=R(3+5*ss((t-12)/4)),v=R(7*pulse(t,0,28));

  line(x,y-24,x,y+v,ice,2);disc(x,y+v,3,gl,lemon);
  for(let d of sides){
   line(x,y+v,x+d*gap,y+v+7,ice,2);line(x+d*gap,y+v+7,x+d*(gap-3),y+v+11,grey,2)
  }
  if(t<17)coin(x,y+v+9,t);else if(t<25)coin(x,y+v+9+R(7*ss((t-17)/7)),t);
  if(t>=24)twirl(x,b+14,t-24);
  mark(195,b+10,t-17);dude(220,0,-1,{up:a})

 }else if(i===28){
  for(let d of sides){
   let x=m+d*70,y=b+9-lift;
   for(let k=-1;k<=1;k++)disc(x+k*6,y+abs(k)*3,k?5:7,grey,'#94a0ce');
   let z=t-(d===1?6:0),flash=(z>=7&&z<10)||(z>=15&&z<18);
   if(flash)poly(z%2?W:Y,x,y+3,x-d*24,y+6,x-d*18,y+10,x-d*38,y+12,x-d*15,y+4,x-d*20,y+1);
   for(let j=0;j<3;j++)box(x-7+j*7,y+7+(t*5+j*13)%12,2,3,H);
   dude(m+d*27,0,d,{blink:flash,up:flash?1:0,pal:flash?goldPal:colour},flash?23:27)

  }
 }else if(i===29){
  let x=m+80-151*ss(t/35),y=b+25-lift;
  dude(x,0,-1,{lean:-3,run:1,blink:true});ribbon(x+11,y-12,1,W);
  for(let j=1;j<=3;j++){let X=x+27+j*11;if(X<253)diamond(X,y-8+sin(t*.6+j)*2,1,ice)}
 }else if(i===30){
  let v=R(10*sin(t*.58)*(1-ss((t-18)/10))),y=h+4-lift;
  for(let d of sides){
   line(m+v,y,m+v+d*77,y-2,honey,2);
   for(let j=0;j<2;j++)little(m+v+d*(55+j*29),y+8,1,t,{face:-d,lean:d*3,pal:d>0?scarlet:colour,run:.75})
  }
  box(m+v-2,y-5,5,11,ruby);box(m+v-3,y-1,7,3,lemon);
  for(let d of sides)box(m+d*9,y-8,1,16,ice);
 }else if(i===31){
  let x=m-34+71*ss((t-11)/10),y=h-lift;
  for(let d of sides){
   dude(m+94*d,0,-d,{pal:d<0?colour:scarlet,up:.9,lean:-d*3});
   let X=m+d*79;line(X,y+10,X,y-7,gl,2);
   diamond(X,y-7,5,d<0?H:ruby);diamond(X,y-7,2,W);
   for(let j=-3;j<=3;j++)stroke(X,y+j,x,y+j,d===1?(abs(j)<2?'#ffaaaa':ruby):(abs(j)<2?L:M))
  }
  shine(x,y,7+R(sin(t)*2),W);twirl(x,y,t-18,Y)
 }else if(i===32){
  let y=base+14-lift;
  for(let k=-1;k<=1;k++){
   let x=m+k*24,stop=14+k*4;
   cut(x-11,y-12,23,25,ink,2);cut(x-10,y-11,21,23,gl,2);box(x-9,y-10,19,21,t<stop?ivory:W);
   lettering(t<stop?String((t*3+k+10)%10):'7',x,y,12,16,t<stop?grey:ruby);
   if(t>=stop)shine(x+7,y-8,3*pulse(t,stop,6),Y)
  }
  for(let d of sides){dude(m+d*56,1,-d,{up:t>18?1:0,blink:t>18});twirl(m+d*80,h,t-18)}
 }else if(i===33){
  for(let d of sides){
   let x=m+d*82;
   for(let j=0;j<3;j++){
    let u=t-j*6-(d>0?2:0);if(u<0||u>18)continue;
    let y=R(b+23-ss(u/10)*(10-j%2));x=m+d*(68+j*14);
    if(u<10){box(x-1,y,3,min(10,b+29-y),G);diamond(x,y,4,[H,Y,P][j]);diamond(x,y,2,W)}else twirl(x,y,u-10,[H,Y,P][j])
   }
  }
  for(let j=-1;j<=1;j++)dude(m+j*39,j?1:0,j<1?1:-1,{up:abs(sin(t*.62+j)),blink:true})
 }else if(i===34){
  let x=65+172*ss(t/35);
  for(let j=10;j>=0;j--){
   let X=x-13*j,y=h-lift+R(4*sin(t*.49-j*.9));if(X<51||X>247)continue;
   if(j%3===2)little(X,b+28-lift,1,t,{run:1,up:1});
   if(j){
    diamond(X,y-7,5,gl);disc(X,y,8,green,mint);diamond(X+1,y,4,green);box(X-3,y+5,7,2,Y)
   }else{
    for(let d of sides)line(X-6,y-4,X-15,y-10+(d>0?0:6),Y,2);
    cut(X-11,y-8,23,17,ink,3);cut(X-10,y-7,21,14,green,3);
    oval(X+6,y+3,10,5,ruby);box(X+2,y+2,13,2,W);
    disc(X+3,y-4,4,W,ink);box(X+10,y-1,6,2,Y);box(X-9,y-9,17,2,Y)
   }
  }
 }else if(i===35){
  let x=121+116*ss(t/35),y=b+27-lift;
  dude(x,0,1,{run:1,lean:3,up:1,blink:t%6<2});
  let trap=x-38+7*sin(t*.75);
  chest(trap,y-R(abs(sin(t*.74))*4),abs(sin(t*.74)),true);
  speed(trap-14,y-12);
  for(let j=0;j<2;j++)box(x+15+j*5,y-23+j*5,3,4,L)
 }
}

// The stage is the full inset of the wooden sign. The actors run along its lower edge.
function crest(x,y){
 const shade='#643645',gold='#ec9640',shineGold='#ffda73',cream='#fff3bc';
 for(let d of [-1,1]){
  for(let j=0;j<3;j++){
   let X=x+d*(17-j*2),Y=y-10+j*7;
   poly(ink,X,Y,X+d*(26-j*4),Y-5,X+d*(19-j*4),Y+5,X,Y+9);
   poly(gold,X,Y+1,X+d*(23-j*4),Y-3,X+d*(17-j*4),Y+4,X,Y+7);
   stroke(X,Y+2,X+d*(20-j*4),Y-2,shineGold,2)
  }
 }
 diamond(x,y+1,29,ink);diamond(x,y,27,shade);diamond(x,y,25,shineGold);
 diamond(x,y,22,gold);diamond(x,y,20,'#392246');diamond(x,y,18,'#171e42');
 for(let d of [-1,1]){
  diamond(x+23*d,y,3,ink);diamond(x+23*d,y,2,cream);
  diamond(x,y+d*23,2,cream)
 }
 poly('#073275',x,y-16,x+12,y,x,y+16,x-12,y);
 poly('#1aa8ff',x,y-16,x+12,y,x,y+4,x-12,y);
 poly('#89ffff',x,y-16,x,y+4,x-12,y);
 poly('#2851ba',x-12,y,x,y+4,x,y+16);
 poly('#0987ec',x+12,y,x,y+16,x,y+4);
 poly('#b6ffff',x,y-9,x+5,y,x,y+4,x-5,y);
 shine(x-3,y-5,3,W)
}
function velvet(d,w,t){
 const x=d<0?48:252, edge=x-d*w, y=floorY+12;
 if(!w)return;
 ctx.save();ctx.beginPath();ctx.rect(min(x,edge),y,w,90);ctx.clip();
 const colors=['#0d1643','#162660','#223982','#2e51ae','#426adc','#365bbc','#294899','#1e3380','#132256'];
 for(let j=0;j<w;j++){
  const X=d<0?edge-1-j:edge+j;
  let k=floor((((j+3)*6.1/(w+17))%1)*9);
  const a=R(cos(j*38.33/(w+17))*2);
  box(X,y,1,90,colors[k]);
  box(X,y,1,5,'#0a133b77');box(X,y+85,1,5,'#0a133b88');
  for(let q of [0,1]){
   let yy=q===0?y+6-a:y+81+a;
   box(X,yy,1,4,'#12204d');box(X,yy+1,1,2,k<2||k>=7?'#c07743':'#ffcb66')
  }
 }
 for(let j=16;j<w;j+=22){
  const X=edge+d*j;
  diamond(X,y+14,2,'#f0bb65');diamond(X,y+76,2,'#f0bb65');
  diamond(X,y+45,3,'#8bb1fe');diamond(X,y+45,1,L)
 }
 // The two embroidered halves meet exactly when the curtains close.
 if(w>52)crest(edge,y+45);
 if(w<101){
  box(min(edge,edge+4*d),y,4,90,ink);
  box(min(edge,edge+2*d)+d,y,2,89,'#ffd370')
 }
 ctx.restore()
}
function curtains(f,first){
 // 24 fps. Both pullers get into place before the cloth moves.
 const g=first?f+17:f;
 const arrive=ss(g/4)-ss((g-36)/6);
 const close=ss((g-4)/11)-ss((g-23)/12);
 const w=R(102*close),hit=pulse(g,14,6);
 for(let d of both)velvet(d,w,g);
 if(g>=14&&g<=24){
  for(let d of both){shine(150+d*43,floorY+56,5*pulse(g,14,9),Y);shine(150+d*26,floorY+37,3*pulse(g,15,8),W)}
  shine(145,floorY+50,7*pulse(g,15,7),W)
 }
 for(let d of both){
  let rail=d<0?48:252,edge=rail-d*w;
  let x=cap(edge+d*(14+R(4*hit)),52,248),dash=g>=4&&g<15||g>23&&g<=35;
  let stride=dash?R(abs(sin(g*.88))*3):0;
  let py=base+R(27*arrive)-stride-R(4*hit);
  let aim=g<22?-d:d;
  // Disappear behind the bottom edge while the sign itself stays still.
  ctx.save();ctx.beginPath();ctx.rect(36,base+1,228,30);ctx.clip();
  if(dash&&g%3===0)poof(x-aim*10,base+25,2,-aim);
  little(x,py,d<0?1:0,g,{face:aim,lean:dash?aim*3:-d*hit*2,blink:g===16||g===17,run:dash?1:0,up:.52});
  ctx.restore();
  if(g<2||g>39)continue;
  const anchor=edge+d*3;
  let lineY=floorY+96;
  let gripX=x-9*d,gripY=py-13;
  stroke(anchor,lineY,gripX,gripY,ink,4);stroke(anchor,lineY,gripX,gripY,honey,2);
  diamond(anchor,lineY,4,ink);diamond(anchor,lineY,3,'#c2783c');diamond(anchor,lineY-1,2,'#ffdf89');
  palm(gripX,gripY)
 }
}
function demo(i,transition='carry'){
 const score=sets[i][2]/10,ref={kind:'JP',tier:'GOLD',role:'ADC',desc:'JP GOLD ADC'};
 const from=score>=6.5?6.44:7.11;
 return {score,avg:6.5,m:10,ref,effect:i,diff:Math.round((score-6.5)*100)/100,transition,
  before:{score:from,avg:6.22,m:9,diff:Math.round((from-6.22)*100)/100,ref}}
}

// Signboards are painted once for each result. Motion never changes their lettering.
const swaps=[["carry","ふたりでお引っ越し"],["wagon","荷車でお届け"],["balloon","気球便"],["crane","巻き上げクレーン"],["rail","看板特急"],["carpet","空飛ぶじゅうたん"],["raft","いかだで川下り"],["booster","ロケット発進"],["lift","地下エレベーター"],["dragon","龍の背中"],["curtain","ミニオンの幕"],["castle","お城の鉄扉"],["paper","巻物を広げて"],["paint","大きなペンキローラー"],["soap","泡のおそうじ"],["zip","ファスナーを閉じて"],["bricks","レンガ職人"],["treasure","宝箱を開けて"],["vine","お花のアーチ"],["ice","氷を割って"],["bolt","稲妻で真っ二つ"],["portal","魔法の入口"],["smoke","忍者の煙玉"],["fire","炎の輪"],["stars","星降る夜空"],["tide","水槽にダイブ"],["tiles","魔法のパズル"],["duel","魔法の押し合い"],["jelly","スライム大発生"],["saucer","空飛ぶ円盤"]]
;
const plates=[surface(300),surface(300)];
function plate(n,c,i){
 const a=plates[n],key=JSON.stringify(c?[c.score,c.avg,c.diff,c.ref.kind,c.ref.tier,c.ref.role]:[]);
 if(a.labelKey===key)return a;
 const s=slate();use(a);ctx.drawImage(s,30,floorY,240,120);

 if(!c){
  box(48,74,204,90,'#20294c');
  for(let d of both){
   for(let j=0;j<3;j++)diamond(150+d*(54+j*13),119,4-j,'#f9c878')
  }
  crest(150,119)
 }else if(c.ref.kind==='solo'){
  box(48,74,204,90,'#25243b');
  lettering('CS/MIN',150,93,90,19,'#ffd68e',1.6,1);
  lettering(c.score.toFixed(2),150,137,133,44,ink,1.6);
  lettering(c.score.toFixed(2),150,134,133,44,'#fff3cb',1.6)
 }else{paintScore(c);comparison(c)}

 a.labelKey=key;return a
}
function showPlate(a,x=0,y=0,s=1){
 if(s<=0)return;
 const w=R(240*s),h=R(120*s);
 ctx.drawImage(a,30,62,240,120,R(150+x-w/2),R(122+y-h/2),w,h)
}
function clipBox(x,y,w,h,fn){
 if(w<=0||h<=0)return;
 ctx.save();ctx.beginPath();ctx.rect(R(x),R(y),R(w),R(h));ctx.clip();fn();ctx.restore()
}
function outlined(x,y,a,b,col,size=2){
 stroke(x,y,a,b,ink,size+2);stroke(x,y,a,b,col,size)
}
function tire(x,y,r,f){
 oval(x,y,r+1,r+1,ink);oval(x,y,r,r,'#616c91');oval(x,y,r-2,r-2,coal);
 for(let d of both)stroke(x,y,x+d*(r-1)*cos(f*.65),y+d*(r-1)*sin(f*.65),ivory,2);
 diamond(x,y,2,honey)
}
function chime(x,y,u,c=Y){
 if(u<=0||u>=1)return;
 for(let j=0;j<9;j++){
  let z=2*PI*j/9,r=3+out(u)*20;
  shine(x+cos(z)*r,y+sin(z)*r,R(3*arc(u)),j%2?W:c)
 }
}
function plumes(x,y,u){
 if(u<0||u>=1)return;
 for(let j=0;j<4;j++){
  let X=x+(j-1.5)*u*17,Y0=y-R(abs(sin(j*13+2))*u*12),r=R(arc(u)*(4+j));
  if(r){oval(X,Y0,r,r,'#b4bcd5');oval(X+1,Y0-1,r-1,r-1,ivory)}
 }
}
function hauling(k,f,old,newer){
 const u=ss((f-6)/30),v=ss(f/6)-ss((f-36)/7);
 const move=f>6&&f<36,walk=move?1:0,leap=move?R(abs(sin(f*.73))*2):0;
 const front=k===1||k===5||k===9?-1:1;
 const bob=move?R(1.6*sin((f-6)*.85)):0;
 function worker(x,y,d,kind=1,c=colour,up=1){
  little(x,y,kind,f,{run:walk,face:d,up,lean:d*walk*2,blink:f===5||f===37,pal:c})
 }
 function edgePair(Y0){
  for(let d of both){
   let x=150+d*(66+Y0*.18),y=base+26*v+d*2*sin(f*.65);
   worker(x,y,-d,d===1?1:0,colour,.55+.45*sin(f*.9))
  }
 }
 if(k===2){ // balloon lift
  for(let n=0;n<2;n++){
   let y=R((n-u)*178);
   if(y>145||y< -150)continue;
   showPlate(n?newer:old,0,y);
   for(let d of both){
    let x=150+d*(93+4*v),a=y+84+R(3*sin(f*.55+d));
    let Y0=y+164;
    outlined(x,a+13,x,Y0,honey,1);outlined(x,a+18,150+d*109,Y0,honey,1);
    for(let j=0;j<3;j++){
     let yy=a+j*12,X=x+d*(j%2?4:-3);
     oval(X,yy,9,12,ink);oval(X,yy,8,11,[H,P,Y][j]);oval(X-2,yy-4,2,3,W);diamond(X,yy+12,2,G)
    }
    worker(x,base+26*v,-d,0)
   }
  }
 }else if(k===3){ // crane, lower the old board and winch in the other
  let y=R(153*ss((f-5)/14)-153*ss((f-21)/15));
  for(let d of both){
   let x=150+d*93;
   outlined(x,60,x,76+y,honey,2);
   for(let j=0;j<25;j++){let z=73+y-j*7;if(z>=62)box(x-2,z,5,2,'#99503d')}
  }
  showPlate(f<20?old:newer,0,y);
  for(let d of both){
   let x=150+d*94,py=base+R(26*v+2*sin(f*.9));
   tire(x-d*22,base+14,9,f<20?f:-f);outlined(x-d*22,base+14,x,py-11,honey,2);
   worker(x,py,-d,d<0?1:0);palm(x-d*11,py-11)

  }
 }else if(k===7){ // boosters
  const fly=cap((f-7)/11),land=cap((f-20)/16);
  const y=R(f<20?-160*fly*fly:149*(1-out(land))+6*pulse(f,33,5));
  const b=base+y;
  for(let d of both){
   const x=150+d*68;
   cut(x-11,b-6,22,10,ink,2);box(x-8,b-2,16,4,'#a9aec4');
   for(let j=-2;j<=2;j++){
    let a=R((20-5*abs(j)+4*sin(j*3+f*2))*v);
    if(a>0){box(x-2+j*3,b+4,4,a,'#ed532d');box(x-1+j*3,b+4,2,a*.8,Y)}
   }
  }
  showPlate(f<20?old:newer,0,y);edgePair(157-50*pulse(f,7,24));
  for(let d of both)plumes(150+d*52,196,(f-30)/10)
 }else if(k===8){
  for(let d of both){
   const x=150+105*d;
   box(x-4,62,8,125,'#303c5c');box(x-2,62,3,124,'#a6bbd0');
   for(let j=0;j<9;j++)box(x-5,67+j*14,10,2,'#69849c');
   cut(x-8,72+80*u,16,24,ink,2);box(x-6,74+80*u,12,20,glowGold);
  }
  for(let n=0;n<2;n++){
   let y=R((n-u)*150);
   showPlate(n?newer:old,0,y);
   box(36,base+y,228,4,ink);box(38,base+y,224,2,honey);
   for(let j=0;j<18;j++)box(40+j*12,base+y,5,2,'#783541')
  }
  for(let d of both)worker(150+d*90,base+R(v*27)-2,-d)
 }else{
  // A pair of independent teams exchange the real signs edge-to-edge.
  for(let n=0;n<2;n++){
   let dx=R(front*(u-n)*(k===4?313:284)),dy=move?R(1+sin(f*.85+n*2)):0;
   let c=150+dx,dir=front,s=n?newer:old;
   if(abs(dx)>278)continue;
   let y=base+dy;
   if(k===0){
    for(let j of [-1,1]){
     let x=c+j*70,feet=base+R(v*27)-leap;
     worker(x,feet,dir,j===1?0:1);
     if(move&&f%4===1)poof(x-12,204,2,-1)
    }
    showPlate(s,dx,dy);
    if(v>.8)for(let j of [-1,1])for(let d of both){
     let x=c+j*70+d*10;outlined(x,y+7,x,y-1,H,2);palm(x,y)
    }
   }else if(k===1){
    showPlate(s,dx,dy);
    cut(c-108,y-2,216,9,ink,2);box(c-105,y,210,5,'#bc6841');box(c-101,y,202,2,honey);
    for(let j of both){
     tire(c+74*j,y+14,9,f*walk*dir);
     if(v>.7)plumes(c+74*j,204,(f-33)/8)
    }
    let x=c-97;outlined(c-106,y+3,x,y+10,honey);
    worker(x,base+25-leap,-1,1,colour,.6);palm(x+8,y+8)
   }else if(k===4){
    let y=base;showPlate(s,dx,0);
    cut(c-113,y-3,238,17,ink,2);box(c-111,y,234,11,'#a73246');box(c-110,y,224,3,honey);
    for(let j=-2;j<=1;j++)tire(c+j*43,y+16,7,f*walk);
    cut(c+64,y+1,48,26,ink,4);box(c+66,y+3,44,20,'#1667ae');
    worker(c+80,y+26,1,1,colour,.38);
    box(c+98,y+1,6,13,'#625b7c');box(c+96,y,10,4,honey);diamond(c+107,y+10,3,Y);
    tire(c+101,y+20,6,f*walk)

   }else if(k===5){
    showPlate(s,dx,dy);
    for(let j=-124;j<124;j++){
     let Y0=y+4+R(3*sin(f*.55+j*.09));
     box(c+j,Y0,1,7,ink);box(c+j,Y0+1,1,4,j%15===0?Y:'#9f54ec');box(c+j,Y0+5,1,1,honey)
    }
    for(let d of both){worker(c+d*91,y+26,dir,0,d===1?violet:colour,.9);for(let j=0;j<5;j++)shine(c+d*(14+21*j),y+19+sin(f+j)*4,2+sin(f+j),j%2?Y:H)}
   }else if(k===6){
    showPlate(s,dx,dy);
    for(let j=0;j<2;j++){cut(c-120,y+j*6,240,7,ink,2);box(c-117,y+1+j*6,234,4,'#b25e39');box(c-117,y+2+j*6,234,1,honey)}
    for(let j of both){
     let x=c+83*j;
     worker(x,y+26,dir,j===1?0:1);
     let end=x-8*sin(f*.65);
     outlined(x+7,y+10,end,y+17,honey,2);cut(end-3,y+13,7,10,'#e99044',1)
    }
   }else{
    showPlate(s,dx,dy);
    for(let j=14;j>=0;j--){
     let x=c+81-j*13,Y0=base+11+R(4*sin(f*.55+j*.8));
     if(j%4===1)worker(x,base+26-leap,dir,1);
     diamond(x,Y0-7,5,Y);oval(x,Y0,10,8,ink);oval(x,Y0,9,7,'#17a489');diamond(x,Y0,5,'#56f4b3');box(x-4,Y0+5,9,2,honey)
    }
    let x=c+95;
    outlined(x,y,x-15,y-16,Y,2);cut(x-13,y-5,25,20,ink,4);cut(x-12,y-4,23,17,'#09957c',4);
    oval(x+5,y+10,11,5,'#e84956');box(x+1,y+8,14,2,W);oval(x+4,y+1,5,5,W);diamond(x+5,y+1,3,ink);
    worker(c+63,y+25,dir,0,goldPal)
   }
  }
  if(k===6)for(let j=0;j<282;j++){
   const y=base+R(17+3*sin(j*.16-f*.61));box(j+9,y,1,5,B);box(j+9,y,1,2,H);if(j%30<10)box(j+9,y,1,1,W)
  }
 }
}
const glowGold='#f6b95e';

// Draw a cover over the entire text rectangle before exchanging both the numbers and caption.
function craft(k,f,old,next){
 const u=ss((f-4)/14)-ss((f-23)/15),v=ss(f/5)-ss((f-37)/6);
 const x0=48,x1=252,y0=74,y1=164,cx=150,cy=119;
 const red='#ec4057',green='#58daa0',deep='#114c57',ruby='#992a44',metal='#8394bd',vio='#c69cfc',tan='#ebaa60';
 const y=R(90*u),w=R(102*u),t=f*.55;
 function under(x,pal=colour,dir=1){
  x=cap(x,52,248);let yy=base+R(27*v)-R(abs(2*sin(t)));
  clipBox(36,base+1,228,30,()=>little(x,yy,1,f,{face:dir,run:1,lean:dir*2,up:1,pal}));
 }
 function side(d,travel,pal=colour){
  let x=R(150+d*(65+travel*.15)),yy=base+R(26*v+2*sin(t));
  clipBox(36,base+1,228,30,()=>little(x,yy,0,f,{face:-d,lean:-d*2,blink:f===20,up:.6+sin(t)*.4,pal}));
  return x

 }
 const crop=fn=>clipBox(x0,y0,204,90,fn);
 const direct=k===13||k===14||k===20||k===26||k===27;
 showPlate(!direct&&f>=20?next:old);
 if(k===10){curtains(f,false);return}
 if(k===11){
  crop(()=>{
   for(let d of both){
    let x=150+d*(102-w),a=d<0?x-w:x;
    clipBox(a,y0,w,90,()=>{
     box(a,y0,w,90,'#251f38');
     for(let j=0;j<7;j++){
      let X=x+d*(j*17+8);
      box(X-7,74,15,90,'#844438');box(X-6,74,2,90,'#b26542');box(X+3,74,3,90,'#69334a');
      for(let h of [86,153]){box(X-9,h-4,19,8,ink);box(X-9,h-2,19,4,metal);diamond(X,h,2,W)}
     }
     box(x-3,74,7,90,ink);box(x-2,74,5,90,metal);
     let X=x+d*22;diamond(X,119,12,ink);diamond(X,119,10,tan);oval(X,122,6,8,ink);oval(X,122,4,6,Y);oval(X,122,2,4,ruby)
    })
   }
   if(f>=16&&f<=25){
    let span=R(37*pulse(f,16,9));cut(150-span,cy-5,2*span+1,11,ink,2);box(150-span,cy-2,2*span+1,5,metal);diamond(150,cy,6,honey)
   }
  });
  for(let d of both){
   let X=150+d*(96-w*.76);under(X,colour,-d);outlined(X,base+15,X,151,metal);palm(X,base+5)
  }
 }else if(k===12){
  let yy=y0+y;
  crop(()=>{
   box(48,y0,204,y,'#e3ac61');box(53,y0,194,y,'#ffe5a3');
   for(let d of both){box(cx+d*89,y0,2,y,ruby);for(let n=0;n<6;n++)if(n*14+9<y)diamond(cx+d*94,y0+6+n*14,2,ruby)}
   clipBox(48,y0,204,y,()=>{
    for(let d of both){for(let j=0;j<4;j++)box(cx+d*54-19,99+j*12,39-j%2*9,3,'#bd714e')}
    diamond(cx,cy,25,ruby);diamond(cx,cy,22,red);starSeal(cx,cy,Y)
   })
  });
  box(44,yy-3,212,7,ink);box(45,yy-2,210,4,tan);box(45,yy-2,210,1,ivory);
  for(let d of both){
   cut(150+d*104-4,yy-6,9,13,G,2);const hand=side(d,yy+13);outlined(hand,base+14,150+d*104,yy,honey,1);palm(hand,base+11)
  }
 }else if(k===13||k===14){
  let sweep=ss((f-5)/31),d=k===13?1:-1,X=150+d*(R(224*sweep)-112);
  crop(()=>{
   clipBox(d>0?48:X,74,d>0?X-48:252-X,90,()=>showPlate(next));
   for(let j=0;j<90;j+=3){
    let span=R(5+4*sin(j*.35+f*.47)+9*abs(sin(j*.2)));
    if(k===13)box(X-span,74+j,span+4,3,j%2?'#11ba84':'#30d6a5');
    else{
     let r=4+j%5;let b=X+span+3;
     oval(b,74+j,r,r,'#92d6fb');oval(b,72+j,r-1,r-1,W);
     shine(b+10,74+j,3*pulse(f,7+j%15,8),L)
    }
   }
   cut(X-7,72,15,93,ink,3);box(X-5,74,11,90,k===13?green:H);box(X-4,75,3,88,W)
  });
  let xx=X-11*d;
  outlined(X,84,X,166,iceWire,2);outlined(X,166,xx,177,iceWire,2);outlined(xx,177,xx,194,G,3);
  under(xx-d*10,k===14?violet:colour,d);palm(xx,192)
 }else if(k===15){
  let X=48+2*w;
  crop(()=>{
   box(48,74,2*w,90,'#522b7a');
   for(let d of both){
    for(let j=0;j<8;j++)box(48,119+d*(7+4*j),2*w,2,j%2?'#783e9a':'#6941af');
    for(let j=0;j<w/5;j++){
     let xx=48+j*10+(d>0?5:0);box(xx,cy+(d>0?-1:-6),5,8,ink);box(xx+1,cy+(d>0?0:-5),3,6,ivory)
    }
    stroke(X,119,252,119+d*(102-w)*.4,ink,6);stroke(X,119,252,119+d*(102-w)*.4,vio,2)
   }
  });
  cut(X-8,cy-10,17,21,ink,3);cut(X-6,cy-8,13,17,honey,2);
  outlined(X,cy+4,X,186,tan);under(X,colour,f<21?1:-1);palm(X,190)
 }else if(k===16){
  crop(()=>{
   for(let j=0;j<6;j++)for(let n=-1;n<7;n++){
    let start=(5-j)*2+((n+7)%3),a=out((f-start)/5)-ss((f-23-j*2-(n+7)%2)/5);
    if(a<=0)continue;
    let x=48+34*n+(j%2)*17,yy=74+j*15-R(90*(1-a));
    box(x,yy,34,15,ink);cut(x+1,yy+1,32,13,j%2?'#7c638a':'#645677',2);box(x+3,yy+1,28,2,'#b89aa7');box(x+4,yy+10,25,2,'#483756')
   }
  });
  for(let d of both){
   let x=side(d,98+63*(1-u));let a=150+d*103,Y0=R(85+62*(1-u));
   outlined(x,base+16,a,Y0-7+sin(t)*7,tan);
   cut(a-5,Y0-10+sin(t)*7,12,8,metal,2);
   if(f%5===1)shine(a,Y0,4,Y)
  }
 }else if(k===17){
  crop(()=>{
   for(let d of both){
    let h=R(45*u),yy=d<0?74:164-h;
    clipBox(48,yy,204,h,()=>{
     box(48,yy,204,h,'#6d2d40');for(let j=0;j<3;j++)box(48,yy+j*15,204,12,'#a74036');
     for(let a of both){
      let x=150+a*70;box(x-7,yy,14,h,ink);box(x-5,yy,10,h,G);box(x-3,yy,4,h,Y);
      for(let n=0;n<3;n++)diamond(x,yy+8+n*14,2,ivory)
     }
     box(48,d>0?yy:yy+h-6,204,6,honey)
    })
   }
   if(f>=13&&f<=27){
    let y=cy+R(65*(1-pulse(f,13,14)));
    cut(134,y-14,32,28,ink,3);cut(137,y-11,26,22,Y,2);oval(150,y-3,4,4,ink);box(148,y,5,6,ink)
   }
  });
  for(let d of both){side(d,146-y*.35,goldPal);coin(150+d*56,base+15+8*sin(t),f)}
 }else if(k===18){
  crop(()=>{
   for(let j=0;j<13;j++){
    let x=48+17*j,h=R(110*(ss((f-3-j%5)/10)-ss((f-23-j%4)/11)));
    for(let n=0;n<h;n+=5){
     let xx=x+R(3*sin(n*.12+j));
     oval(xx,164-n,14,9,deep);oval(xx+3,164-n,10,6,(n+j)%2?'#278d69':'#38b673')
    }
   }
   for(let j=1;j<12;j+=2){
    let x=48+17*j,h=R(110*(ss((f-3-j%5)/10)-ss((f-23-j%4)/11)));
    for(let n=0;n<3;n++)if(h>18+n*24){
     let X=x+sin(j)*4,Y0=150-n*27-j%3*6;
     for(let a=0;a<5;a++)oval(X+5*cos(a*1.257),Y0+5*sin(a*1.257),3,3,[P,ivory,'#f8a255'][(j+n)%3]);
     diamond(X,Y0,3,Y)
    }
   }
  });
  for(let d of both){let x=side(d,171-u*53);cut(x-9,base+14,19,10,green,2);for(let j=0;j<3;j++)box(x-d*10,base+4+((f*3+j*7)%22),2,3,H)}
 }else if(k===19){
  crop(()=>{
   for(let n=0;n<12;n++){
    let xx=48+17*n,h=R(105*(ss((f-n%5)/12)-ss((f-22-n%4)/7)));
    if(!h)continue;
    box(xx,74,17,h,n%2?'#78caef':'#56a6df');box(xx+2,74,3,h,L);
    poly(H,xx,73+h,xx+17,73+h,xx+9,84+h)
   }
   if(f>=15&&f<28){
    for(let j=0;j<9;j++){const a=2*PI*j/9;stroke(cx,cy,cx+95*cos(a),cy+59*sin(a),L,2)}
    shine(cx,cy,R(12*pulse(f,15,12)),W)
   }
   for(let j=0;j<31;j++){let a=(f-22-j%5)/10;if(a>=0&&a<1)diamond(50+(j*37)%200,74+(j*19)%62+a*83,4,L)}
  });
  for(let d of both){let x=side(d,142,colour),y=base+10+6*sin(t);outlined(x,base+17,x-19*d,y,honey);diamond(x-19*d,y,6,H)}
 }
}
const iceWire='#cedaf0';
function starSeal(x,y,c){
 for(let j=0;j<5;j++){
  let a=j*PI*.4;
  poly(c,x,y-1,x+cos(a-.6)*8,y+sin(a-.6)*8,x+cos(a)*17,y+sin(a)*17,x+cos(a+.6)*8,y+sin(a+.6)*8)
 }
 diamond(x,y,6,W)
}

// Each reveal reads only the prior and the newly measured plate.
function magic(k,f,old,next){
 const u=ss((f-4)/15)-ss((f-22)/17),v=ss(f/6)-ss((f-36)/7),s=ss((f-5)/32);
 const t=f*.55,cyan='#6ffafa',lime='#9dff89',plum='#a66beb',red='#ff4c63';
 function mage(d,y,a=H){
  let x=R(150+d*(47+y*.25));y=base+R(26*v+2*sin(f*.7+d));
  clipBox(36,base+1,228,30,()=>little(x,y,0,f,{face:-d,lean:-d*2,up:1,blink:f===20,pal:a===red?scarlet:a===plum?violet:colour}));
  let px=x-18*d,py=y-18+R(2*sin(f*.65));
  clipBox(36,base+1,228,30,()=>{outlined(x-d*8,y-7,px,py,honey,1);diamond(px,py,5,ink);diamond(px,py,4,a);shine(px,py,2,W)})
 }
 function cast(d,dx,dy,c){let x=150+d*80;outlined(x,base+6,dx,dy,c);mage(d,base+24,c)}
 const crop=fn=>clipBox(48,74,204,90,fn);
 if(k===29){
  let center=f<20?ss((f-5)/12):1-ss((f-23)/14);
  let radius=R(100*(1-center))/100;
  for(let j=0;j<26;j++){let x=30+(j*43)%235,y=68+(j*37)%126;shine(x,y,3*pulse(f,7+j%8,24),j%2?H:W)}
  showPlate(f<20?old:next,0,-33*center,radius);
  const x=150+R(160*(1-v)),y=81+R(3*sin(f*.59));
  if(center>.05){
   poly('#5fdffe99',x-14,y+2,x+14,y+2,x+45,y+66-center*40,x-45,y+66-center*40);
   for(let j=0;j<5;j++)box(x-20,y+8+(j*7+f*(f<20?6:1))%29,40,1,L)
  }
  oval(x,y,34,9,ink);oval(x,y,31,7,plum);oval(x,y-7,18,12,H);oval(x,y-7,16,10,'#112954');
  clipBox(x-14,y-17,28,19,()=>little(x,y+8,1,f,{up:1}));
  box(x-29,y+1,58,4,'#502e88');for(let j=-3;j<=3;j++)diamond(x+j*8,y+3,2,(j+f)%3?Y:W);
  return
 }
 const direct=[20,21,26,27].includes(k);
 showPlate(direct||f<21?old:next);
 if(k===20){
  crop(()=>{
   for(let j=0;j<30;j++){
    let x=R(28+244*s+9*sin(j*1.7+f*.7)),y=74+3*j;
    clipBox(48,y,x-48,3,()=>showPlate(next));
    box(x-6,y,12,3,M);box(x-2,y,5,3,W)
   }
   for(let j=0;j<8;j++)shine(28+244*s+18*sin(j+f),78+j*11,3,L)
  });
  let x=52+196*s;little(x,base+26,0,f,{run:1,lean:2,up:1});diamond(x,base,6,Y)
 }else if(k===21){
  let r=R(128*s);
  crop(()=>{
   ctx.save();ctx.beginPath();ctx.arc(150,119,r,0,2*PI);ctx.clip();showPlate(next);ctx.restore();
   for(let j=0;j<95;j++){
    let a=j*2*PI/95+f*.19;
    for(let i=0;i<2;i++){let b=r+(i?3:0)+2*sin(a*5+f*.4);diamond(150+R(b*cos(a)),119+R(b*sin(a)),i?2:3,i?L:plum)}
   }
   for(let j=0;j<11;j++){let a=f*.23+j*.58;shine(150+cos(a)*(r-8),119+sin(a)*(r-8),3,W)}
  });
  for(let d of both)mage(d,141+sin(f*.6)*4,plum)
 }else if(k===22){
  for(let d of both){
   let X=150+d*110*(1-ss(f/12));if(f<12)diamond(X,base-60*arc(f/12),5,ink);
   mage(d,161-22*pulse(f,5,13))
  }
  crop(()=>{
   if(f>=19&&f<=22)box(48,74,204,90,'#a29ac0');
   for(let j=0;j<25;j++){
    let a=j*2.4,r=R((27+9*sin(j*17))*u);
    let x=150+(j%5-2)*45*u,y=119+(floor(j/5)-2)*21*u;
    if(r>0){oval(x,y,r+2,r+2,'#555073');oval(x,y,r,r,'#a29ac0');oval(x+2,y-5,r-1,max(0,r-3),'#eee5da')}
   }
   if(f>=16&&f<25){for(let d of both){box(150+d*11-5,115,10,7,ink);box(150+d*11-3,116,5,4,Y)}}
  })
 }else if(k===23){
  crop(()=>{
   for(let j=0;j<52;j++){
    let x=48+j*4,h=R((95+14*sin(f*.6+j)+13*sin(j*.73-f*.4))*u);
    if(u===1)h=max(h,92);
    if(h<1)continue;
    box(x,164-h,4,h,'#be3145');box(x,164-h*.83,4,h*.83,'#ff7835');box(x,164-h*.62,4,h*.62,Y);
    box(x,164-h*.35,4,h*.35,ivory)
   }
   for(let j=0;j<22;j++)diamond(49+(j*57)%200,163-(j*25+f*4)%88,2,Y)
  });
  for(let d of both)mage(d,160-47*u,red)
 }else if(k===24){
  crop(()=>{
   let w=R(u*102);
   box(48,74,w,90,'#171433');box(252-w,74,w,90,'#171433');
   for(let j=0;j<64;j++){
    let x=(j*59+f*4)%228,y=75+(j*31)%89;
    if(x>=w+10&&x<194-w)continue;
    stroke(48+x,y,48+x-10,y+6,j%3===0?plum:M);shine(48+x,y,1+(j%3),W)
   }
   if(f>=14&&f<29){let X=150+R(75*(ss((f-14)/13)-.5));starSeal(X,119+8*cos(f*.4),Y);shine(X,115,4,W)}
  });
  for(let d of both)mage(d,143+9*sin(f*.51),plum)
 }else if(k===25){
  crop(()=>{
   for(let j=0;j<102;j++){
    let q=R((102+5*sin(j*.22-f*.65)+4*sin(j*.32))*u);if(!q)continue;
    box(48+j*2,164-q,2,q,'#1258bd');box(48+j*2,164-q,2,q*.58,'#058ccf');box(48+j*2,164-q,2,5,H);box(48+j*2,164-q,2,2,L)
   }
   for(let j=0;j<14;j++)if(u>.3)oval(52+(j*33)%190,163-((j*13+f*2)%R(95*u)),2,2,L);
   if(u>.45)for(let j=0;j<4;j++){
    let d=j%2?-1:1,X=150+R(d*(f*6-122+34*sin(j*4))),Y0=97+j*16+3*sin(.5*f+j);
    poly(G,X-4*d,Y0,X-14*d,Y0-6,X-14*d,Y0+6);oval(X,Y0,9,5,G);oval(X,Y0-1,7,3,Y);box(X+4*d,Y0-2,2,2,ink)
   }
  });for(let d of both)mage(d,161-45*u)
 }else if(k===26){
  crop(()=>{
   for(let j=0;j<12;j++)for(let h=0;h<5;h++){
    const x=48+j*17,y=74+h*18,a=f-(j*7+h*11)%25-4;
    if(a>=4)clipBox(x,y,17,18,()=>showPlate(next));
    if(a>0&&a<8){
     let size=R(9*pulse(a,0,8));
     cut(x+8-size,y+9-size,2*size,2*size,[H,vioTile,Y,greenTile][(j+h)%4],1);
     shine(x+8,y+9,size*.5,W)
    }
   }
  });for(let d of both)mage(d,131+sin(f*.59)*13,d>0?plum:H)
 }else if(k===27){
  const x=R(27+248*ss((f-4)/34)+sin(f*.56)*25*pulse(f,4,34));
  crop(()=>{
   clipBox(48,74,x-48,90,()=>showPlate(next));
   for(let j=0;j<90;j++){
    let X=x+R(4*sin(j*.3-f));
    box(X-14,74+j,14,1,M);box(X,74+j,14,1,red);box(X-3,74+j,6,1,W)
   }
   for(let d of both)stroke(150+d*105,118,x,118,d<0?H:'#ff947c',4);
   shine(x,118,10+R(sin(t)*4),W)
  });for(let d of both)mage(d,149,d>0?red:H)
 }else{
  crop(()=>{
   for(let j=0;j<17;j++){
    let x=48+j*13,len=R(u*(104+9*sin(j+f*.44)));
    if(!len)continue;
    box(x-7,74,14,len,'#208b7a');box(x-6,74,13,len,lime);
    oval(x,74+len,7,8,'#218e79');oval(x,72+len,6,7,lime);
    box(x-2,73+len,2,3,W)
   }
   if(u>.83){
    for(let d of both){oval(150+d*17,111,5,7,ink);box(148+d*17,107,3,3,W);oval(150+d*29,121,6,3,'#ffc09e')}
    oval(150,124,8,5,ink);box(140,118,21,5,lime);box(147,126,7,2,P)
   }
  });
  for(let d of both)mage(d,147+8*sin(t),lime)
 }
}
const vioTile='#9866ff',greenTile='#48d9a2';
function switchSign(c,i,k,f){
 const a=plate(0,c.before,i),b=plate(1,c,i);use(sheet);
 if(f===0||f>=42){showPlate(f===0?a:b);return}
 ctx.save();ctx.globalAlpha=1;
 clipBox(36,floorY,228,148,()=>{

  if(k<10)hauling(k,f,a,b);
  else if(k<20)craft(k,f,a,b);
  else magic(k,f,a,b)
 });
 ctx.restore()
}

// A visual placeholder only. It never enters the sampling engine.
function standby(d){
 if(!d?.cfg?.enabled||d.cfg.mode!=='always'||d.visible||d.card)return null;
 let caption='WAITING';
 if(d.live)caption=d.live.t<60*d.cfg.start?'AT '+d.cfg.start+':00':'TRACKING';
 else if(d.status&&d.status!=='waiting')caption='LINKING';

 return {placeholder:caption,still:true,effect:0,score:0,ref:{desc:caption}}
}
const waitingBoards=new Map();
function waitingPlate(caption){
 if(!waitingBoards.has(caption)){
  const tile=surface(300);
  const s=slate();use(tile);

  ctx.drawImage(s,30,floorY,240,120);
  paintScore({score:0});
  lettering(caption,150,147,144,21,'#ffda91',1.8,1);
  for(let d of both){diamond(150+d*85,147,4,'#be7d4c');diamond(150+d*85,147,2,'#ffe098')}

  waitingBoards.set(caption,tile)
 }
 return waitingBoards.get(caption)
}

function draw(cv,i,time,card){
 if(card?.placeholder){
  const img=waitingPlate(card.placeholder);
  use(cv);ctx.drawImage(img,36,62,228,148,0,0,cv.width,cv.height);return
 }
 const c=card||demo(i),dur=c.end&&c.at?(c.end-c.at)/1000:5;
 const k=max(0,swaps.findIndex(t=>t[0]===c.transition));
 const intro=c.transition==='none'||c.nofx?0:44;
 const speed=max(1,(intro+72)/(24*dur)),age=c.still?7:max(0,time)*speed;
 const frame=floor(age*24+.00001),t=floor((frame-intro)/2);
 if(frame<intro)switchSign(c,i,k,frame);
 else{
  let sign=plate(1,c,i);use(sheet);
  const front=t>=0&&t<36&&!c.nofx&&c.ref.kind!=='solo'?(i<12?act(i,t):extra(i,t)):null;
  showPlate(sign);
  if(front)front()
 }
 use(cv);ctx.drawImage(sheet,36,62,228,148,0,0,cv.width,cv.height)
}
window.Minion={draw,demo,swaps,standby,names:sets.map(s=>s[0])}
})();

