import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import type { PsMindfulnessMedia } from '@/services/api/psTools';
import { toolPalette } from '@/theme';

type Props = {
  media: PsMindfulnessMedia;
  playing: boolean;
};

/** HTML5 media inside the existing WebView dependency — no extra native player package. */
export function MindfulnessMedia({ media, playing }: Props) {
  const html = useMemo(() => {
    const safeUrl = media.url.replace(/"/g, '&quot;');
    const tag =
      media.type === 'video'
        ? `<video id="m" playsinline controls preload="metadata" src="${safeUrl}" style="width:100%;max-height:220px;border-radius:12px;background:#1a1220;"></video>`
        : `<audio id="m" controls preload="metadata" src="${safeUrl}" style="width:100%;"></audio>`;
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" />
<style>body{margin:0;padding:8px;background:#f7f1ea;font-family:sans-serif;}</style></head>
<body>${tag}<script>
const el=document.getElementById('m');
function sync(play){if(!el)return; if(play){const p=el.play(); if(p&&p.catch)p.catch(()=>{});} else {el.pause();}}
document.addEventListener('message', (e)=>{ try{ const d=JSON.parse(e.data); sync(!!d.play);}catch(err){} });
window.addEventListener('message', (e)=>{ try{ const d=typeof e.data==='string'?JSON.parse(e.data):e.data; sync(!!d.play);}catch(err){} });
sync(${playing ? 'true' : 'false'});
</script></body></html>`;
  }, [media.type, media.url, playing]);

  return (
    <View style={styles.wrap}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.web}
        scrollEnabled={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={Platform.OS === 'ios' ? false : undefined}
        injectedJavaScript={`window.postMessage(JSON.stringify({play:${playing ? 'true' : 'false'}}), '*'); true;`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 240,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: toolPalette.line,
    marginBottom: 12,
    backgroundColor: '#f7f1ea',
  },
  web: { flex: 1, backgroundColor: 'transparent' },
});
