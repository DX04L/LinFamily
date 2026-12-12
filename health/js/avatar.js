// A front-facing, parametric surface made of horizontal sections. Display only.
// x, y, radius are in design units. Proportions stay fixed regardless of personal measurements.
export function drawAvatar(canvas, dark) {
  const g = canvas.getContext('2d');
  canvas.width = 960; canvas.height = 1800;
  g.scale(3, 3);
  g.translate(160, 0);
  const waist = 3;
  let seed = 8193;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const dot = (p, r) => {g.beginPath(); g.arc(p.x,p.y,r,0,Math.PI*2); g.fill();};
  function surface(rows, n, sign = 1, type = '') {
    const rings = rows.map(([y,c,w], j) => Array.from({length:n+1}, (_,i) => {
      const a = Math.PI*((i + (i === 0 || i === n ? 0 : (random()-.5)*.67))/n-.5);
      const z = Math.cos(a), x = Math.sin(a);
      const t = (j === 0 || j === rows.length-1) ? 0 : z;
      let dy = (random()-.5)*8*t;
      if (type === 'chest') {
        if (y < 120) dy += 6*z;
        if (y >= 128 && y < 165) dy += Math.sin(Math.abs(x)*Math.PI)*6;
        if (y > 218) dy -= 5*z;
      }
      if (type === 'face') dy -= t*4;
      return {x:sign*(c+w*x),y:y+dy,z,a};
    }));
    const triangles = [];
    for(let j=1;j<rings.length;j++) for(let i=1;i<=n;i++) {
      const a=rings[j-1][i-1], b=rings[j-1][i], c=rings[j][i-1], d=rings[j][i];
      if(random()<.5) triangles.push([a,b,c],[c,b,d]);
      else triangles.push([a,b,d],[c,a,d]);
    }
    // Soft studio lighting with fine white wire and bright vertices.
    for(const tri of triangles) {
      const [a,b,c]=tri, x=(a.x+b.x+c.x)/3, y=(a.y+b.y+c.y)/3;
      const z=(a.z+b.z+c.z)/3, ang=(a.a+b.a+c.a)/3;
      const side=sign*Math.sin(ang);
      let light = .29 + z*.26 - .20*side + Math.pow(1-z,4)*.36;
      if (type==='face') light += .08 + Math.cos(y/34)*.09 - Math.pow(y/83,4)*.08;
      if(type==='chest') {
        light += .23*Math.exp(-Math.pow((Math.abs(x)-27)/21,2)-Math.pow((y-136)/23,2));
        light -= .10*Math.exp(-Math.pow((y-168)/12,2));
        light += .16*Math.exp(-Math.pow((x+8)/15,2));
        light -= .17*Math.exp(-Math.pow((y-293)/26,2));
      }
      if(type==='leg') light += .12*Math.sin(y/22) - (y>525?.07:0);
      light += (random()-.5)*(type==='face'?.12:.21);
      const mix = Math.max(.02,Math.min(1,light));
      const color = (lo,hi)=>Math.round(lo+(hi-lo)*mix);
      g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.lineTo(c.x,c.y); g.closePath();
      g.fillStyle = 'rgb('+color(0,115)+','+color(44,241)+','+color(88,255)+')';
      g.fill();
      g.lineWidth=.94; g.strokeStyle=g.fillStyle; g.stroke();
    }
    g.lineJoin='round';
    for(const [a,b,c] of triangles) {
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.lineTo(c.x,c.y);g.closePath();
      g.lineWidth=type==="face"?.28:.48;
      g.strokeStyle='rgba(235,255,255,'+(.13+random()*.22)+')';g.stroke();
    }
    g.fillStyle='rgba(250,255,255,.82)';
    for(const ring of rings) for (const p of ring) if(random()<(type==="face"?.12:.32)) dot(p,random()*.95+.48);
  }
  for(const s of [-1,1]) {
    // Hands and gently spread fingers.
    for(let i=0;i<4;i++) {
      const x=115+i*4;
      const y=[334,339,336,330][i];
      surface([[305,x-4,2.7],[319,x,2.7],[y-3,x+1,2],[y,x,.3]],3,s);
    }
    surface([[272,109,9],[281,112,10],[291,115,12],[302,117,12.7],[311,120,10],[316,120,8]],6,s);
    surface([[287,108,4],[300,105,5],[310,102,3.5],[315,100,.5]],4,s);
    surface([[104,57,4],[109,61,12],[117,65,17],[130,68,19],[143,71,18],
      [156,75,16],[170,79,16],[184,83,15],[196,86,13],[207,89,13],
      [217,92,14.5],[229,95,15],[242,99,13.5],[256,103,11.5],[269,107,10],[283,112,10]],8,s);
    // Calves, ankles and feet
    surface([[239,29,28],[254,30,31],[270,31,32],[285,31,32],[299,32,31],
      [314,33,30],[330,35,28],[345,36,26],[360,37,23],[376,38,21],
      [390,39,18],[402,40,18],[415,41,17],[428,42,18],[441,43,20],[455,44,21],
      [469,45,20],[483,46,18],[497,47,15.5],[511,48,13],[525,49,11.3],
      [538,50,11],[548,50,12],[558,51,12],[567,54,14],[576,59,17],[583,61,18],
      [586,61,16],[588,60,12]],10,s,'leg');
  }
  surface([[54,0,19],[68,0,19],[78,0,19],[86,0,21],[92,0,32],[99,0,50],
    [106,0,64],[116,0,68],[127,0,67],[140,0,62],[154,0,59],[168,0,55],
    [181,0,51+waist*.6],[195,0,48+waist],[209,0,47+waist],[223,0,49+waist],
    [237,0,54+waist*.65],[250,0,58+waist*.4],[264,0,61],[277,0,59],
    [288,0,48],[296,0,19],[305,0,1]],16,1,'chest');
  surface([[4,0,2],[6,0,12],[10,0,20],[16,0,26],[24,0,29],[34,0,30],
    [43,0,29],[52,0,27],[61,0,24],[68,0,20],[74,0,13],[78,0,7],[79,0,.5]],11,1,'face');
  g.globalCompositeOperation='source-atop';
  const wash=g.createLinearGradient(0,0,0,600);
  ['#07375733','#04264599','#00264099','#01507633'].forEach((c,i)=>wash.addColorStop(i/3,c));
  g.fillStyle=wash;g.fillRect(-160,0,320,600);
  g.globalCompositeOperation='screen';
  function trace(path,color,width=1,fill=false){
    const line=new Path2D(path);
    g.strokeStyle=color;g.shadowColor=color;g.shadowBlur=12;g.lineWidth=width;
    if(fill){g.fillStyle=color;g.fill(line);}
    g.stroke(line);
  }
  // Stylised paired light paths. No anatomical measurements.
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    trace('M3 77V108L29 130M5 94L45 109Q67 115 70 150L88 210 108 273 116 298M3 166L7 240 28 284 38 391 49 538', '#42dfffaa',2);
    trace('M9 113Q27 93 43 135T27 166Q7 162 7 146Z','#fb688846',1.6,true);
    trace('M3 107L25 128 26 151M23 127L36 134M25 140L13 150M7 176Q32 179 45 164M8 185Q29 191 43 176M8 195Q27 201 41 189','#a5f8ff85',1.5);
    trace('M4 250L37 255 27 280 8 268ZM35 306L30 360 38 397 49 446 50 501','#54e6ff77',1.4);
    for(const [x,y,r] of [[67,130,9],[89,211,6],[38,396,8],[50,542,4]]){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.strokeStyle='#81f5ffbb';g.stroke();
    }
    g.restore();
  }
  trace('M8 136Q17 120 27 133Q36 148 20 166Q-7 154 0 139Z','#ff537b99',2,true);
  trace('M-43 176Q-20 161 23 179L-28 196Z','#2eeaff60',1,true);
}
