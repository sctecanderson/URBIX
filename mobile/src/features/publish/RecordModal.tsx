import { type CameraRecordingOptions, CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Txt } from '@/components/ui';

import { MAX_BYTES, MAX_SECONDS, type Media } from './media';

const options: CameraRecordingOptions = { maxDuration: MAX_SECONDS, maxFileSize: MAX_BYTES };

export function RecordModal({ onClose, onRecorded }: { onClose: () => void; onRecorded: (media: Media) => void }) {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const discarded = useRef(false);
  const [cameraPermission, requestCamera] = useCameraPermissions();
  const [micPermission, requestMic] = useMicrophonePermissions();
  const [ready, setReady] = useState(false);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState('');
  const granted = !!cameraPermission?.granted && !!micPermission?.granted;

  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt.getTime()) / 1000)), 250);
    return () => clearInterval(timer);
  }, [startedAt]);

  async function allow() {
    await requestCamera();
    await requestMic();
  }

  async function record() {
    const start = new Date();
    setStartedAt(start);
    setSeconds(0);
    setProblem('');
    try {
      const video = await camera.current?.recordAsync(options);
      if (video && !discarded.current) {
        const length = Math.min(MAX_SECONDS, Math.round((Date.now() - start.getTime()) / 1000));
        onRecorded({ kind: 'video', uri: video.uri, capturedAt: start, seconds: length });
      }
    } catch {
      setProblem('A gravação falhou. Tente de novo.');
    } finally {
      setStartedAt(null);
    }
  }

  function close() {
    discarded.current = true;
    if (startedAt) camera.current?.stopRecording();
    onClose();
  }

  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <View style={styles.root}>
        {granted ? (
          <CameraView
            ref={camera}
            style={StyleSheet.absoluteFill}
            mode="video"
            videoQuality="720p"
            videoBitrate={5_000_000}
            onCameraReady={() => setReady(true)}
          />
        ) : (
          <View style={styles.center}>
            <Txt color="#fff" style={styles.text}>
              Para gravar, libere a câmera e o microfone. Se já negou, ative nos ajustes do celular.
            </Txt>
            <Pressable accessibilityRole="button" style={styles.allow} onPress={allow}>
              <Txt weight="bold" color="#10141B">Permitir</Txt>
            </Pressable>
          </View>
        )}

        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" style={[styles.close, { top: insets.top + 12 }]} onPress={close}>
          <Icon name="close" size={26} color="#fff" />
        </Pressable>

        {granted ? (
          <View style={[styles.controls, { bottom: insets.bottom + 28 }]}>
            <Txt weight="semibold" color="#fff" style={styles.shadow}>
              {problem || (startedAt ? `${seconds} s de ${MAX_SECONDS} s` : `Até ${MAX_SECONDS} segundos`)}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={startedAt ? 'Parar gravação' : 'Começar gravação'}
              disabled={!ready}
              style={[styles.ring, !ready && styles.waiting]}
              onPress={() => (startedAt ? camera.current?.stopRecording() : record())}>
              <View style={startedAt ? styles.stop : styles.shutter} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  text: { textAlign: 'center' },
  allow: { height: 48, paddingHorizontal: 32, borderRadius: 14, backgroundColor: '#FFD00A', alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  controls: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 14 },
  shadow: { backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, overflow: 'hidden' },
  ring: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  waiting: { opacity: 0.4 },
  shutter: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#FF3B30' },
  stop: { width: 32, height: 32, borderRadius: 6, backgroundColor: '#FF3B30' },
});
