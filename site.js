{const D=document.documentElement,b=document.getElementById('lang');
b.onclick=()=>{const l=D.lang=='he'?'en':'he';D.lang=l;D.dir=l=='he'?'rtl':'ltr';try{localStorage.setItem('lang',l)}catch(e){}}}
