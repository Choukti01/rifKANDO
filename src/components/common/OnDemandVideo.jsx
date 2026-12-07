import { useState } from 'react';
import { PlayIcon } from '@heroicons/react/24/solid';
import { useTranslation } from 'react-i18next';
import { getImageUrl } from '../../utils/imageUtils';
import './onDemandVideo.css';

export default function OnDemandVideo({ source }) {
  const { t } = useTranslation();
  const [activeSource, setActiveSource] = useState(null);
  const label = t('gallery.playVideo');

  // Do not mount a media source until the buyer asks to play it. Preload hints
  // alone do not prevent browsers from downloading video metadata.
  if (activeSource === source && source) {
    return <video className="on-demand-video__player" src={getImageUrl(source)} controls autoPlay playsInline aria-label={label} />;
  }

  return (
    <button className="on-demand-video__play" type="button" onClick={() => setActiveSource(source)}>
      <PlayIcon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
