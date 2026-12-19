import GeoJSON from 'ol/format/GeoJSON';
import WKT from 'ol/format/WKT';
import Geometry from 'ol/geom/Geometry';

export async function readShapefile(
  zip: File | undefined,
  files: File[],
): Promise<string> {
  const [{ unzipSync }, shpjs, { default: proj4 }, { default: clipping }] =
    await Promise.all([
      import('fflate'),
      import('shpjs'),
      import('proj4'),
      import('polygon-clipping'),
    ]);
  const entries = new Map<string, Uint8Array>();
  if (zip) {
    let size = 0;
    const contents = unzipSync(new Uint8Array(await zip.arrayBuffer()), {
      filter: (entry) => {
        if (
          !/\.(shp|prj)$/i.test(entry.name) ||
          entry.name.startsWith('__MACOSX/')
        ) {
          return false;
        }
        size += entry.originalSize;
        if (size > 30_000_000) {
          throw new Error('ZIP 解压后的范围文件超过 30 MB');
        }
        return true;
      },
    });
    for (const [name, bytes] of Object.entries(contents)) {
      entries.set(name.toLowerCase(), bytes);
    }
  } else {
    for (const file of files.filter((file) =>
      /\.(shp|prj)$/i.test(file.name),
    )) {
      entries.set(
        file.name.toLowerCase(),
        new Uint8Array(await file.arrayBuffer()),
      );
    }
  }

  const polygons: import('polygon-clipping').Polygon[] = [];
  for (const [name, bytes] of entries) {
    if (!name.endsWith('.shp')) {
      continue;
    }
    const projection = entries.get(name.slice(0, -4) + '.prj');
    const prj = projection
      ? new TextDecoder().decode(projection).trim()
      : undefined;
    if (prj) {
      try {
        proj4(prj);
      } catch {
        throw new Error('无法识别 .prj 坐标系，请转换为 WGS 84 后重新导入');
      }
    }
    const shapes = (shpjs.parseShp ?? shpjs.default.parseShp)(
      new Uint8Array(bytes).buffer,
      prj,
    );
    for (const shape of shapes) {
      if (shape?.type === 'Polygon') {
        polygons.push(
          shape.coordinates.map((ring) => ring.map(([x, y]) => [x, y])),
        );
      } else if (shape?.type === 'MultiPolygon') {
        for (const polygon of shape.coordinates) {
          polygons.push(polygon.map((ring) => ring.map(([x, y]) => [x, y])));
        }
      }
    }
  }
  if (!polygons.length) {
    throw new Error('文件中没有可用的 Shapefile 面要素');
  }
  if (
    polygons.some((polygon) =>
      polygon.some((ring) =>
        ring.some(
          ([x, y]) =>
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            Math.abs(x) > 180 ||
            Math.abs(y) > 90,
        ),
      ),
    )
  ) {
    throw new Error(
      '面坐标超出经纬度范围，请同时导入同名 .prj 或转换为 WGS 84',
    );
  }

  const coordinates = clipping.union(polygons);
  if (!coordinates.length) {
    throw new Error('影像检索范围为空，请检查面要素');
  }
  const geometry: Geometry = new GeoJSON().readGeometry({
    type: 'MultiPolygon',
    coordinates,
  });
  return new WKT().writeGeometry(geometry);
}
