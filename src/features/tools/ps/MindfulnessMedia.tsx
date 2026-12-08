import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import type { PsMindfulnessMedia } from '@/services/api/psTools';
import { toolPalette } from '@/theme';

type Props = {
  media: PsMindfulnessMedia;
  playing: boolean;
};

/** HTML5 media inside the existing WebView dependency — no extra native player package. */
export function MindfulnessMedia({ media, playing }: Props) {
  const webViewRef = useRef<WebView>(null);
  const html = useMemo(() => {
    const safeUrl = media.url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const tag =
      media.type === 'video'
        ? `<video id="m" playsinline webkit-playsinline controls preload="metadata" src="${safeUrl}" style="width:100%;max-height:220px;border-radius:12px;background:#1f1f1f;"></video>`
        : `<audio id="m" controls preload="metadata" src="${safeUrl}" style="display:block;width:100%;height:44px;accent-color:#8a0f4d;"></audio>`;
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1" />
<style>body{margin:0;padding:8px;background:#fff8fb;font-family:Arial,sans-serif;}audio,video{outline-color:#8a0f4d;}</style></head>
<body>${tag}<script>
const el=document.getElementById('m');
window.setYuktiOnePlayback=function(play){if(!el)return;if(play){const p=el.play();if(p&&p.catch)p.catch(()=>{});}else{el.pause();}};
</script></body></html>`;
  }, [media.type, media.url]);

  const syncPlayback = useCallback(() => {
    webViewRef.current?.injectJavaScript(`window.setYuktiOnePlayback?.(${playing ? 'true' : 'false'}); true;`);
  }, [playing]);

  useEffect(() => {
    syncPlayback();
  }, [syncPlayback]);

  return (
    <View style={styles.wrap}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html }}
        style={styles.web}
        scrollEnabled={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        onLoadEnd={syncPlayback}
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
    backgroundColor: toolPalette.white,
  },
  web: { flex: 1, backgroundColor: 'transparent' },
});
