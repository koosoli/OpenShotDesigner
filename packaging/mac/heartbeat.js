(function(){function beat(){try{fetch('/__heartbeat',{method:'POST',keepalive:true}).catch(function(){});}catch(e){}}
beat();setInterval(beat,3000);
window.addEventListener('pageshow',beat);
window.addEventListener('pagehide',function(){try{if(navigator.sendBeacon)navigator.sendBeacon('/__close');else fetch('/__close',{method:'POST',keepalive:true}).catch(function(){});}catch(e){}});})();
