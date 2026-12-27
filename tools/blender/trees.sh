#!/bin/sh
# Makes every tree in assets/trees again: sh tools/blender/trees.sh <python with bpy> <folder with the Poly Haven models> [names]
# The models are the 1k glTF versions, one folder each. One at a time: the big ones need up to 10 GB of memory.
py=$1; src=$2; shift 2; want=" $* "
go() { n=$1; m=$2; s=$3; shift 3; case "$want" in "  "|*" $n "*) "$py" tools/blender/tree.py "$src/$m/$m.gltf" assets/trees $n $s "$@" || exit 1;; esac; }
go oak island_tree_02 2.3 --leaf island_tree_02_leaves --trunk island_tree_02 --twig island_tree_02_branches --tris 900
go ash tree_small_02 2.4 --leaf tree_small_02_leaves --trunk tree_small_02_trunk --twig tree_small_02_branches --tris 900
go tall jacaranda_tree .95 --leaf jacaranda_tree_leaves --trunk jacaranda_tree_trunk --twig jacaranda_tree_branches --tris 900
go fir fir_tree_01 1.05 --object fir_tree_01_b --leaf fir_tree_01_twig --trunk fir_tree_01_trunk_b --twig fir_tree_01_bark,fir_tree_01_dead_branches --tris 300
go spruce fir_sapling_medium 1.15 --object fir_sapling_medium_a --leaf fir_sapling_medium_twigs --trunk fir_sapling_medium_branches --twig fir_sapling_medium_branches_dead --tris 500
go pine pine_sapling_medium 1.1 --object pine_sapling_medium_a --leaf pine_sapling_medium_twig --trunk pine_sapling_medium_bark --twig pine_sapling_medium_dead_branches --tris 600
go bush searsia_burchellii .95 --object searsia_burchellii_medium --leaf searsia_burchellii_leaves --twig searsia_burchellii,searsia_burchellii_twigs
go quiver quiver_tree_01 2.6 --leaf quiver_tree_01_leaf --trunk quiver_tree_01_trunk --tris 700
