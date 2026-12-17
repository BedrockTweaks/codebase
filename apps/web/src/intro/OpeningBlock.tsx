import type { JSX } from 'react';
import { bedrock } from './bedrock';

// Project the joined cube with the same camera, winding and face lighting as frame zero.
const silhouette = 'M0 -1.57313 1.41421 -.86603 1.41421 .86603 0 1.57313 -1.41421 .86603 -1.41421 -.86603Z';

export function OpeningBlock(): JSX.Element {
  return (
    <svg viewBox={'-19.35 -19.35 38.7 38.7'} aria-hidden={'true'}>
      <defs>
        <image id={'bt-bedrock'} href={bedrock} x={-1} y={-1} width={2} height={2} imageRendering={'pixelated'} />
      </defs>
      <g transform={'translate(.91924 .64952)'}>
        <path d={silhouette} transform={'scale(8.475)'} fill={'#d4edff'} />
        <path d={silhouette} transform={'scale(8.255)'} fill={'#080916'} />
        <g transform={'scale(8.01)'}>
          <use href={'#bt-bedrock'} transform={'matrix(-.707107 .353553 -.707107 -.353553 0 -.866025)'} />
          <g transform={'matrix(.707107 .353553 0 .866025 -.707107 .353553)'}>
            <use href={'#bt-bedrock'} />
            <rect x={-1} y={-1} width={2} height={2} fill={'black'} opacity={0.4} />
          </g>
          <g transform={'matrix(.707107 -.353553 0 .866025 .707107 .353553)'}>
            <use href={'#bt-bedrock'} />
            <rect x={-1} y={-1} width={2} height={2} fill={'black'} opacity={0.2} />
          </g>
        </g>
      </g>
    </svg>
  );
}
