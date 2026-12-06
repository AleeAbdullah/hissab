export const APP_STORE_URL = 'https://apps.apple.com/app/tally-stick-split-bills/id6831827291';

export function StoreButtons() {
  return (
    <div className="store-buttons" aria-label="App availability">
      <a className="store-button store-button-live" href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
        <span className="store-glyph" aria-hidden="true">iOS</span>
        <span><small>Download on the</small>App Store</span>
      </a>
      <div className="store-button" aria-disabled="true">
        <span className="play-glyph" aria-hidden="true" />
        <span><small>Coming to</small>Google Play</span>
      </div>
    </div>
  );
}
