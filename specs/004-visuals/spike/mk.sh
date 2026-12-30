cd /tmp/sp && npx esbuild main.js --bundle --format=esm --minify --charset=utf8 --outfile=out.js --log-level=warning && python3 - <<'P'
s=open('/tmp/sp/index.html').read();j=open('/tmp/sp/out.js').read().replace('</script','<\\/script');open('/tmp/sp/rider_spike.html','w').write(s.replace('/*JS*/',j))
P
ls -la rider_spike.html
