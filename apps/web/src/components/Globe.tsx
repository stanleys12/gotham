'use client';

import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

window.CESIUM_BASE_URL = '/cesium';

interface GlobeProps {
  events: any[];
  onSelectEntity: (entityId: string | null) => void;
}

export default function Globe({ events, onSelectEntity }: GlobeProps) {
  const cesiumContainer = useRef<HTMLDivElement>(null);
  const viewer = useRef<Cesium.Viewer | null>(null);
  const entitiesMap = useRef(new Map<string, Cesium.Entity>());

  useEffect(() => {
    if (!cesiumContainer.current) return;

    let isMounted = true;
    const initViewer = async () => {
      if (!isMounted) return;

      viewer.current = new Cesium.Viewer(cesiumContainer.current!, {
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        infoBox: false,
        navigationHelpButton: false,
        sceneModePicker: false,
        animation: false,
        timeline: false,
        fullscreenButton: false,
        selectionIndicator: true,
        requestRenderMode: true,
        maximumRenderTimeChange: Infinity,
      });

      // Default styling
      viewer.current.scene.globe.enableLighting = true;
      viewer.current.scene.backgroundColor = Cesium.Color.fromCssColorString('#0B0F19');

      // Load countries BORDERS and LABELS
      Cesium.GeoJsonDataSource.load('/countries.geojson', {
        stroke: Cesium.Color.fromCssColorString('#f97316'), // orange borders
        strokeWidth: 2,
        clampToGround: false,
      }).then(async (dataSource) => {
        if (!isMounted || !viewer.current) return;
        
        const entities = dataSource.entities.values;
        for (let i = 0; i < entities.length; i++) {
          const entity = entities[i];
          
          if (entity.polygon) {
            entity.polygon.fill = new Cesium.ConstantProperty(false);
            entity.polygon.outline = new Cesium.ConstantProperty(true);
          }

          if (entity.name) {
             entity.label = new Cesium.LabelGraphics({
               text: entity.name,
               font: '18px Inter, sans-serif',
               fillColor: Cesium.Color.WHITE,
               style: Cesium.LabelStyle.FILL_AND_OUTLINE,
               outlineColor: Cesium.Color.BLACK,
               outlineWidth: 2,
               verticalOrigin: Cesium.VerticalOrigin.CENTER,
               horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
               disableDepthTestDistance: Number.POSITIVE_INFINITY,
               scaleByDistance: new Cesium.NearFarScalar(2000000, 1.0, 15000000, 0.3),
               distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 15000000)
             });
             
             // GeoJsonDataSource usually computes a position for the entity if it's a polygon.
             // If missing, approximate it from the polygon geometry.
             if (!entity.position && entity.polygon?.hierarchy) {
                const hierarchy = entity.polygon.hierarchy.getValue(Cesium.JulianDate.now());
                if (hierarchy && hierarchy.positions && hierarchy.positions.length > 0) {
                  let boundingSphere = Cesium.BoundingSphere.fromPoints(hierarchy.positions);
                  entity.position = new Cesium.ConstantPositionProperty(boundingSphere.center);
                }
             }
          }
        }

        await viewer.current.dataSources.add(dataSource);
        viewer.current.scene.requestRender();
      }).catch((err) => console.error('Failed to load GeoJSON borders:', err));

      // Remove credits for cleaner UI
      const creditContainer = viewer.current.bottomContainer;
      if (creditContainer) {
        creditContainer.style.display = 'none';
      }

      viewer.current.selectedEntityChanged.addEventListener((selectedEntity) => {
        if (selectedEntity && selectedEntity.id) {
          onSelectEntity(selectedEntity.id);
        } else {
          onSelectEntity(null);
        }
      });
    };

    initViewer();

    return () => {
      isMounted = false;
      viewer.current?.destroy();
    };
  }, [onSelectEntity]);

  useEffect(() => {
    if (!viewer.current) return;

    events.forEach(event => {
      const { id, entityId, entityType, location } = event;
      
      const color = entityType === 'aircraft' ? Cesium.Color.CYAN 
        : entityType === 'ship' ? Cesium.Color.ORANGE
        : entityType === 'news' ? Cesium.Color.MAGENTA
        : Cesium.Color.RED;

      const size = entityType === 'news' ? 12 : 8;

      if (entitiesMap.current.has(entityId)) {
        const entity = entitiesMap.current.get(entityId)!;
        entity.position = Cesium.Cartesian3.fromDegrees(location.lng, location.lat, location.alt || 0) as any;
      } else {
        const entity = viewer.current.entities.add({
          id: entityId,
          position: Cesium.Cartesian3.fromDegrees(location.lng, location.lat, location.alt || 0),
          point: {
            pixelSize: size,
            color,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 1,
          },
          label: {
            text: entityType === 'news' ? 'BREAKING NEWS' : entityId,
            font: entityType === 'news' ? 'bold 14px Inter, sans-serif' : '12px Inter, sans-serif',
            fillColor: entityType === 'news' ? Cesium.Color.MAGENTA : Cesium.Color.WHITE,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            outlineWidth: 2,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -10),
          }
        });
        entitiesMap.current.set(entityId, entity);
      }
    });

    viewer.current.scene.requestRender();

  }, [events]);

  return <div ref={cesiumContainer} style={{ width: '100%', height: '100vh', margin: 0, padding: 0 }} />;
}
