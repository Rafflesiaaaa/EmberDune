/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import { mountEmberdune } from './game/bootstrap';

export default function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (rootRef.current) {
      mountEmberdune(rootRef.current);
    }
  }, []);

  return <div ref={rootRef} className="w-full h-full" />;
}
