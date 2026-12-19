USE `chengli-data`;

UPDATE chengli_sar_scene
SET free_download = TRUE
WHERE id IN (
    'Galongla_DP19_20260925',
    'Jilong_DP17_20260914',
    'Jilong_DP20_20260925',
    'Gongga_DP15_20260925',
    'Gongga_DP15_20261012',
    'Gongga_DP15_20261031',
    'Gongga_DP20_20261030'
);

SELECT id, free_download
FROM chengli_sar_scene
WHERE id IN (
    'Galongla_DP19_20260925',
    'Jilong_DP17_20260914',
    'Jilong_DP20_20260925',
    'Gongga_DP15_20260925',
    'Gongga_DP15_20261012',
    'Gongga_DP15_20261031',
    'Gongga_DP20_20261030'
)
ORDER BY id;
