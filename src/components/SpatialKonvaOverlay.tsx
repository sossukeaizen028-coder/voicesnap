import React, { useEffect, useRef, useState } from 'react';
import { Group, Layer, Line, Rect, Stage, Text } from 'react-konva';
import type { CaptionStyleConfig, CompositeScene, SpatialAnnotation } from '../types/studio';

interface SpatialKonvaOverlayProps {
  width: number;
  height: number;
  pins: SpatialAnnotation[];
  safeZone: CaptionStyleConfig['showSafeZones'];
  compositeScene?: CompositeScene;
  spatialBox: {
    xPct: number;
    yPct: number;
    wPct: number;
    hPct: number;
  } | null;
  onUpdateCompositeLayerPos?: (layerId: string, xPct: number, yPct: number) => void;
  onDoubleClickStage: (xPct: number, yPct: number) => void;
}

export const SpatialKonvaOverlay: React.FC<SpatialKonvaOverlayProps> = ({
  width,
  height,
  pins,
  safeZone,
  compositeScene,
  spatialBox,
  onUpdateCompositeLayerPos,
  onDoubleClickStage,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: width, h: height });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setStageSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);

  const w = stageSize.w;
  const h = stageSize.h;

  return (
    <div
      ref={containerRef}
      data-testid="konva-spatial-stage"
      className="absolute inset-0 z-20"
      onDoubleClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
        const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100);
        onDoubleClickStage(xPct, yPct);
      }}
    >
      <Stage width={w} height={h}>
        <Layer>
          {/* Safe-Zone Overlays via Konva */}
          {safeZone !== 'none' && (
            <Group listening={false}>
              <Rect
                x={w * 0.08}
                y={h * 0.12}
                width={w * 0.84}
                height={h * 0.7}
                stroke="#7FE3F0"
                strokeWidth={1}
                dash={[6, 4]}
                opacity={0.75}
                cornerRadius={6}
              />
              <Text
                x={w * 0.09}
                y={h * 0.135}
                text={`${safeZone.toUpperCase()} SAFE ZONE`}
                fontSize={10}
                fontFamily="JetBrains Mono"
                fill="#7FE3F0"
              />
            </Group>
          )}

          {/* Multi-Image Composite Interactive Drag Handles */}
          {compositeScene?.layers
            .filter((l) => l.role !== 'background')
            .map((layer) => {
              const lx = (layer.xPct / 100) * w;
              const ly = (layer.yPct / 100) * h;
              return (
                <Group
                  key={layer.id}
                  x={lx}
                  y={ly}
                  draggable
                  onDragEnd={(evt) => {
                    const nextXPct = Math.max(8, Math.min(92, Math.round((evt.target.x() / w) * 100)));
                    const nextYPct = Math.max(8, Math.min(92, Math.round((evt.target.y() / h) * 100)));
                    onUpdateCompositeLayerPos?.(layer.id, nextXPct, nextYPct);
                  }}
                >
                  <Rect
                    x={-38}
                    y={-26}
                    width={76}
                    height={52}
                    stroke="#7FE3F0"
                    strokeWidth={1}
                    dash={[4, 3]}
                    cornerRadius={6}
                    fill="rgba(127,227,240,0.06)"
                  />
                  <Text
                    x={-34}
                    y={-22}
                    text={`${layer.role.toUpperCase()}`}
                    fontSize={9}
                    fontFamily="JetBrains Mono"
                    fill="#7FE3F0"
                  />
                </Group>
              );
            })}

          {/* Saved Review Pins */}
          {pins.slice(0, 6).map((pin) => (
            <Group key={pin.id} listening={false}>
              <Rect
                x={(pin.xPct / 100) * w}
                y={(pin.yPct / 100) * h}
                width={(pin.wPct / 100) * w}
                height={(pin.hPct / 100) * h}
                stroke={pin.accepted ? '#34D399' : '#7FE3F0'}
                strokeWidth={1.5}
                dash={[5, 4]}
                cornerRadius={4}
              />
            </Group>
          ))}

          {/* Active Double-Click Spatial Canvas Comment Bounding Box */}
          {spatialBox && (
            <Group listening={false}>
              <Rect
                x={(spatialBox.xPct / 100) * w}
                y={(spatialBox.yPct / 100) * h}
                width={(spatialBox.wPct / 100) * w}
                height={(spatialBox.hPct / 100) * h}
                stroke="#F5B451"
                strokeWidth={2}
                dash={[6, 4]}
                fill="rgba(245, 180, 81, 0.12)"
                cornerRadius={6}
              />
              <Line
                points={[
                  (spatialBox.xPct / 100) * w,
                  (spatialBox.yPct / 100) * h - 10,
                  (spatialBox.xPct / 100) * w + 18,
                  (spatialBox.yPct / 100) * h - 10,
                ]}
                stroke="#F5B451"
                strokeWidth={2}
              />
            </Group>
          )}
        </Layer>
      </Stage>
    </div>
  );
};
