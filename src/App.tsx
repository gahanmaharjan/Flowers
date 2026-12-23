import { useState } from 'react';
import { BouquetViewport } from './components/BouquetViewport';
import { EnvelopeScene } from './components/EnvelopeScene';
import type { BouquetPaletteId } from './scene/palettes';

export default function App() {
  const [scene, setScene] = useState<'envelope' | 'bouquet'>('envelope');
  const [palette, setPalette] = useState<BouquetPaletteId>('classic');
  const [title, setTitle] = useState('For You');
  const [message, setMessage] = useState(
    'Some blooms never fade—here is a quiet little bouquet gathered just for you.'
  );

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#12060c]">
      <BouquetViewport
        active={scene === 'bouquet'}
        palette={palette}
        onPaletteChange={setPalette}
        title={title}
        onTitleChange={setTitle}
        message={message}
        onMessageChange={setMessage}
        onReplayEnvelope={() => setScene('envelope')}
      />

      <EnvelopeScene
        active={scene === 'envelope'}
        title={title}
        notePreview={message}
        onOpened={() => setScene('bouquet')}
      />
    </main>
  );
}
