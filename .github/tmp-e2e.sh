set -u; A=app.playhof.hof; W=$RUNNER_TEMP/site
mk() { # version, what to do to the files
  rm -rf $W.new; mkdir -p $W.new; cp index.html $W.new/; cp -r src assets vendor app sw.js $W.new/ 2>/dev/null; rm -rf $W.new/app/node_modules $W.new/app/android $W.new/app/www
  ( cd $W.new; sed -i "s/aegis-shell-v[0-9]*/aegis-shell-v$1/" sw.js; echo ";console.error('E2E-JS $1')" >> src/hof-update-1.0.js; sed -i "s#</head>#<script>console.error('E2E-HTML $1')</script></head>#" index.html; [ "$2" = broken ] && echo "throw new Error('E2E broken')" > src/aegis-2.4.6.js; node app/scripts/files.mjs )
  rm -rf $W; mv $W.new $W; }
f() { adb shell run-as $A ls files/hof 2>/dev/null | tr '\r\n' '  '; }
launch() { adb shell am force-stop $A; adb logcat -c; adb shell am start -n $A/.MainActivity > /dev/null; }
waitf() { for i in $(seq 1 $2); do case " $(f) " in *" $1 "*) echo "ok   $1 after $((i*3))s"; return 0;; esac; sleep 3; done; echo "FAIL no $1; have: $(f)"; adb logcat -d | grep -iE "capacitor|chromium|hof" | cut -c1-260 | tail -40; return 1; }
sees() { for i in $(seq 1 40); do adb logcat -d | grep -q "$1" && { echo "ok   sees $1"; return 0; }; sleep 2; done; echo "FAIL not $1"; adb logcat -d | grep -E "E2E|Capacitor" | cut -c1-200 | tail -20; return 1; }
serve() { python3 -m http.server 8000 -d $W > $RUNNER_TEMP/http.log 2>&1 & S=$!; sleep 2; curl -sf localhost:8000/src/app-files.list | head -1; }
stop() { kill $S; wait $S 2>/dev/null; curl -sf -m 3 localhost:8000/ > /dev/null && echo "FAIL server still up"; }
mk 900 ok; serve; adb install -r app/android/app/build/outputs/apk/debug/app-debug.apk | tail -1
echo "== first start: downloads 900"; launch; waitf next 110 || exit 1
echo "asked for: $(grep -c GET $RUNNER_TEMP/http.log)"; grep GET $RUNNER_TEMP/http.log | cut -d'"' -f2 | head
echo "== second start: runs 900"; launch; sees "E2E-HTML 900"; sees "E2E-JS 900"; waitf good 110 || exit 1
echo "== 901 is broken"; mk 901 broken; stop; serve; launch; waitf next 110 || exit 1
launch; sees "E2E-HTML 901"; sleep 4; launch; sees "E2E-HTML 901"; sleep 4
launch; sees "E2E-HTML 900"; echo "files: $(f)"; waitf bad 3
sleep 40; case " $(f) " in *" next "*) echo 'FAIL took 901 again';; *) echo 'ok   901 not taken again';; esac; grep -c 'GET /src/app-files.list' $RUNNER_TEMP/http.log
echo "== no internet"; stop; launch; sees "E2E-HTML 900"; sees "E2E-JS 900"; sleep 25; adb logcat -d | grep -o 'HOF update.*' | tail -1; adb logcat -d | grep -q "E2E-HTML 901" && echo "FAIL 901 again"
adb shell run-as $A du -k files/hof | tail -1; echo DONE
