// DabiraCraft v2 — block, item, armor and recipe definitions.
// Ids are assigned in table order, so new blocks go at the end of a group
// and code always refers to them by name through B / BLOCKS.

export const AIR = 0;

// ---------------------------------------------------------------- blocks
// [name, def]  tex: {all|top|side|bottom}; shape: cube|cross|torch|slab|stairs|fence|pane|crop
const DEFS = [
  ['Air', { solid: false, transparent: true, noItem: true }],

  // ---- natural stone
  ['Stone', { tex: { all: 'stone' }, hardness: 1.5, tool: 'pickaxe', tier: 1, drop: 'cobblestone', group: 'natural' }],
  ['Granite', { tex: { all: 'granite' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'natural' }],
  ['Diorite', { tex: { all: 'diorite' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'natural' }],
  ['Andesite', { tex: { all: 'andesite' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'natural' }],
  ['Deepslate', { tex: { top: 'deepslate_top', side: 'deepslate', bottom: 'deepslate_top' }, hardness: 3, tool: 'pickaxe', tier: 1, drop: 'cobbled_deepslate', group: 'natural' }],
  ['Cobblestone', { tex: { all: 'cobblestone' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Mossy Cobblestone', { tex: { all: 'mossy_cobblestone' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Cobbled Deepslate', { tex: { all: 'cobbled_deepslate' }, hardness: 3, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Bedrock', { tex: { all: 'bedrock' }, hardness: Infinity, drop: null, group: 'natural' }],
  ['Sand', { tex: { all: 'sand' }, hardness: 0.5, tool: 'shovel', group: 'natural' }],
  ['Red Sand', { tex: { all: 'red_sand' }, hardness: 0.5, tool: 'shovel', group: 'natural' }],
  ['Gravel', { tex: { all: 'gravel' }, hardness: 0.6, tool: 'shovel', group: 'natural' }],
  ['Clay', { tex: { all: 'clay' }, hardness: 0.6, tool: 'shovel', drop: 'clay_ball', dropCount: 4, group: 'natural' }],
  ['Dirt', { tex: { all: 'dirt' }, hardness: 0.5, tool: 'shovel', group: 'natural' }],
  ['Coarse Dirt', { tex: { all: 'coarse_dirt' }, hardness: 0.5, tool: 'shovel', group: 'natural' }],
  ['Podzol', { tex: { top: 'podzol_top', side: 'podzol_side', bottom: 'dirt' }, hardness: 0.5, tool: 'shovel', drop: 'dirt', group: 'natural' }],
  ['Mycelium', { tex: { top: 'mycelium_top', side: 'mycelium_side', bottom: 'dirt' }, hardness: 0.6, tool: 'shovel', drop: 'dirt', group: 'natural' }],
  ['Grass Block', { tex: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' }, hardness: 0.6, tool: 'shovel', drop: 'dirt', tint: 'grass', group: 'natural' }],
  ['Moss Block', { tex: { all: 'moss' }, hardness: 0.1, tool: 'hoe', group: 'natural' }],
  ['Snow Block', { tex: { all: 'snow' }, hardness: 0.2, tool: 'shovel', drop: 'snowball', dropCount: 4, group: 'natural' }],
  ['Ice', { tex: { all: 'ice' }, hardness: 0.5, tool: 'pickaxe', tier: 1, group: 'natural' }],
  ['Packed Ice', { tex: { all: 'packed_ice' }, hardness: 0.5, tool: 'pickaxe', group: 'natural' }],
  ['Water', { tex: { all: 'water' }, liquid: true, solid: false, transparent: true, hardness: -1, noItem: true, tint: 'water', group: 'natural' }],
  ['Lava', { tex: { all: 'lava' }, liquid: true, solid: false, transparent: true, hardness: -1, noItem: true, group: 'natural' }],
  ['Sandstone', { tex: { top: 'sandstone_top', side: 'sandstone_side', bottom: 'sandstone_top' }, hardness: 0.8, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Red Sandstone', { tex: { top: 'red_sandstone_top', side: 'red_sandstone_side', bottom: 'red_sandstone_top' }, hardness: 0.8, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Terracotta', { tex: { all: 'terracotta' }, hardness: 1.2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Orange Terracotta', { tex: { all: 'orange_terracotta' }, hardness: 1.2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Yellow Terracotta', { tex: { all: 'yellow_terracotta' }, hardness: 1.2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Brown Terracotta', { tex: { all: 'brown_terracotta' }, hardness: 1.2, tool: 'pickaxe', tier: 1, group: 'building' }],

  // ---- ores
  ['Coal Ore', { tex: { all: 'coal_ore' }, hardness: 3, tool: 'pickaxe', tier: 1, drop: 'coal', group: 'natural' }],
  ['Iron Ore', { tex: { all: 'iron_ore' }, hardness: 3, tool: 'pickaxe', tier: 2, drop: 'raw_iron', group: 'natural' }],
  ['Copper Ore', { tex: { all: 'copper_ore' }, hardness: 3, tool: 'pickaxe', tier: 2, drop: 'raw_copper', dropCount: 3, group: 'natural' }],
  ['Gold Ore', { tex: { all: 'gold_ore' }, hardness: 3, tool: 'pickaxe', tier: 2, drop: 'raw_gold', group: 'natural' }],
  ['Redstone Ore', { tex: { all: 'redstone_ore' }, hardness: 3, tool: 'pickaxe', tier: 2, drop: 'redstone', dropCount: 4, group: 'natural' }],
  ['Lapis Ore', { tex: { all: 'lapis_ore' }, hardness: 3, tool: 'pickaxe', tier: 2, drop: 'lapis_lazuli', dropCount: 6, group: 'natural' }],
  ['Diamond Ore', { tex: { all: 'diamond_ore' }, hardness: 3.5, tool: 'pickaxe', tier: 3, drop: 'diamond', group: 'natural' }],
  ['Emerald Ore', { tex: { all: 'emerald_ore' }, hardness: 3.5, tool: 'pickaxe', tier: 3, drop: 'emerald', group: 'natural' }],

  // ---- wood
  ['Oak Log', { tex: { top: 'oak_log_top', side: 'oak_log', bottom: 'oak_log_top' }, hardness: 2, tool: 'axe', group: 'natural' }],
  ['Oak Leaves', { tex: { all: 'oak_leaves' }, hardness: 0.2, transparent: true, tint: 'foliage', drop: null, group: 'natural' }],
  ['Oak Planks', { tex: { all: 'oak_planks' }, hardness: 2, tool: 'axe', group: 'building' }],
  ['Oak Sapling', { tex: { all: 'oak_sapling' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Birch Log', { tex: { top: 'birch_log_top', side: 'birch_log', bottom: 'birch_log_top' }, hardness: 2, tool: 'axe', group: 'natural' }],
  ['Birch Leaves', { tex: { all: 'birch_leaves' }, hardness: 0.2, transparent: true, tint: 'foliage', drop: null, group: 'natural' }],
  ['Birch Planks', { tex: { all: 'birch_planks' }, hardness: 2, tool: 'axe', group: 'building' }],
  ['Birch Sapling', { tex: { all: 'birch_sapling' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Spruce Log', { tex: { top: 'spruce_log_top', side: 'spruce_log', bottom: 'spruce_log_top' }, hardness: 2, tool: 'axe', group: 'natural' }],
  ['Spruce Leaves', { tex: { all: 'spruce_leaves' }, hardness: 0.2, transparent: true, tint: 'foliage', drop: null, group: 'natural' }],
  ['Spruce Planks', { tex: { all: 'spruce_planks' }, hardness: 2, tool: 'axe', group: 'building' }],
  ['Spruce Sapling', { tex: { all: 'spruce_sapling' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Jungle Log', { tex: { top: 'jungle_log_top', side: 'jungle_log', bottom: 'jungle_log_top' }, hardness: 2, tool: 'axe', group: 'natural' }],
  ['Jungle Leaves', { tex: { all: 'jungle_leaves' }, hardness: 0.2, transparent: true, tint: 'foliage', drop: null, group: 'natural' }],
  ['Jungle Planks', { tex: { all: 'jungle_planks' }, hardness: 2, tool: 'axe', group: 'building' }],
  ['Jungle Sapling', { tex: { all: 'jungle_sapling' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Acacia Log', { tex: { top: 'acacia_log_top', side: 'acacia_log', bottom: 'acacia_log_top' }, hardness: 2, tool: 'axe', group: 'natural' }],
  ['Acacia Leaves', { tex: { all: 'acacia_leaves' }, hardness: 0.2, transparent: true, tint: 'foliage', drop: null, group: 'natural' }],
  ['Acacia Planks', { tex: { all: 'acacia_planks' }, hardness: 2, tool: 'axe', group: 'building' }],
  ['Acacia Sapling', { tex: { all: 'acacia_sapling' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Dark Oak Log', { tex: { top: 'dark_oak_log_top', side: 'dark_oak_log', bottom: 'dark_oak_log_top' }, hardness: 2, tool: 'axe', group: 'natural' }],
  ['Dark Oak Leaves', { tex: { all: 'dark_oak_leaves' }, hardness: 0.2, transparent: true, tint: 'foliage', drop: null, group: 'natural' }],
  ['Dark Oak Planks', { tex: { all: 'dark_oak_planks' }, hardness: 2, tool: 'axe', group: 'building' }],
  ['Dark Oak Sapling', { tex: { all: 'dark_oak_sapling' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],

  // ---- plants
  ['Oak Fence', { tex: { all: 'oak_planks' }, shape: 'fence', hardness: 2, tool: 'axe', group: 'decor' }],
  ['Ladder', { tex: { all: 'ladder' }, shape: 'ladder', solid: false, transparent: true, hardness: 0.4, tool: 'axe', group: 'decor' }],
  ['Vine', { tex: { all: 'vine' }, shape: 'cross', solid: false, transparent: true, hardness: 0.2, group: 'decor' }],
  ['Tall Grass', { tex: { all: 'tall_grass' }, shape: 'cross', solid: false, transparent: true, hardness: 0, tint: 'grass', group: 'decor' }],
  ['Fern', { tex: { all: 'fern' }, shape: 'cross', solid: false, transparent: true, hardness: 0, tint: 'grass', group: 'decor' }],
  ['Dead Bush', { tex: { all: 'dead_bush' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Poppy', { tex: { all: 'poppy' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Dandelion', { tex: { all: 'dandelion' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Oxeye Daisy', { tex: { all: 'oxeye_daisy' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Cornflower', { tex: { all: 'cornflower' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Red Mushroom', { tex: { all: 'red_mushroom' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Brown Mushroom', { tex: { all: 'brown_mushroom' }, shape: 'cross', solid: false, transparent: true, hardness: 0, group: 'decor' }],
  ['Sugar Cane', { tex: { all: 'sugar_cane' }, shape: 'cross', solid: false, transparent: true, hardness: 0, drop: 'sugar_cane', group: 'decor' }],
  ['Wheat', { tex: { all: 'wheat' }, shape: 'crop', solid: false, transparent: true, hardness: 0, drop: 'wheat', noItem: true, group: 'decor' }],
  ['Carrots', { tex: { all: 'carrots' }, shape: 'crop', solid: false, transparent: true, hardness: 0, drop: 'carrot', noItem: true, group: 'decor' }],
  ['Potatoes', { tex: { all: 'potatoes' }, shape: 'crop', solid: false, transparent: true, hardness: 0, drop: 'potato', noItem: true, group: 'decor' }],
  ['Pumpkin', { tex: { top: 'pumpkin_top', side: 'pumpkin_side', bottom: 'pumpkin_top' }, hardness: 1, tool: 'axe', group: 'decor' }],
  ['Melon', { tex: { top: 'melon_top', side: 'melon_side', bottom: 'melon_top' }, hardness: 1, tool: 'axe', group: 'decor' }],
  ['Cactus', { tex: { top: 'cactus_top', side: 'cactus_side', bottom: 'cactus_top' }, hardness: 0.4, group: 'decor' }],

  // ---- utility / decoration
  ['Crafting Table', { tex: { top: 'table_top', side: 'table_side', bottom: 'oak_planks' }, hardness: 2, tool: 'axe', use: 'crafting', group: 'decor' }],
  ['Furnace', { tex: { top: 'furnace_top', side: 'furnace_side', bottom: 'furnace_top' }, hardness: 3, tool: 'pickaxe', tier: 1, use: 'furnace', group: 'decor' }],
  ['Chest', { tex: { top: 'chest_top', side: 'chest_side', bottom: 'chest_top' }, hardness: 2, tool: 'axe', use: 'chest', group: 'decor' }],
  ['Bookshelf', { tex: { top: 'oak_planks', side: 'bookshelf', bottom: 'oak_planks' }, hardness: 1.5, tool: 'axe', group: 'decor' }],
  ['Torch', { tex: { all: 'torch' }, shape: 'torch', solid: false, transparent: true, hardness: 0.1, light: 14, group: 'decor' }],
  ['Lantern', { tex: { all: 'lantern' }, shape: 'torch', solid: false, transparent: true, hardness: 0.4, light: 15, group: 'decor' }],
  ['Glass', { tex: { all: 'glass' }, hardness: 0.4, transparent: true, group: 'building' }],
  ['Glass Pane', { tex: { all: 'glass' }, shape: 'pane', hardness: 0.4, transparent: true, group: 'building' }],
  ['Barrel', { tex: { top: 'barrel_top', side: 'barrel_side', bottom: 'barrel_top' }, hardness: 2, tool: 'axe', group: 'decor' }],
  ['Stone Bricks', { tex: { all: 'stone_bricks' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Mossy Stone Bricks', { tex: { all: 'mossy_stone_bricks' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Cracked Stone Bricks', { tex: { all: 'cracked_stone_bricks' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Bricks', { tex: { all: 'bricks' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Quartz Block', { tex: { all: 'quartz_block' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Smooth Stone', { tex: { all: 'smooth_stone' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Polished Granite', { tex: { all: 'polished_granite' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Polished Diorite', { tex: { all: 'polished_diorite' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Polished Andesite', { tex: { all: 'polished_andesite' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Oak Stairs', { tex: { all: 'oak_planks' }, shape: 'stairs', hardness: 2, tool: 'axe', group: 'building' }],
  ['Spruce Stairs', { tex: { all: 'spruce_planks' }, shape: 'stairs', hardness: 2, tool: 'axe', group: 'building' }],
  ['Jungle Stairs', { tex: { all: 'jungle_planks' }, shape: 'stairs', hardness: 2, tool: 'axe', group: 'building' }],
  ['Acacia Stairs', { tex: { all: 'acacia_planks' }, shape: 'stairs', hardness: 2, tool: 'axe', group: 'building' }],
  ['Dark Oak Stairs', { tex: { all: 'dark_oak_planks' }, shape: 'stairs', hardness: 2, tool: 'axe', group: 'building' }],
  ['Stone Stairs', { tex: { all: 'stone' }, shape: 'stairs', hardness: 2, tool: 'pickaxe', tier: 1, drop: 'stone_stairs', group: 'building' }],
  ['Cobblestone Stairs', { tex: { all: 'cobblestone' }, shape: 'stairs', hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Sandstone Stairs', { tex: { top: 'sandstone_top', side: 'sandstone_side', bottom: 'sandstone_top' }, shape: 'stairs', hardness: 0.8, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Brick Stairs', { tex: { all: 'bricks' }, shape: 'stairs', hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Nether Brick Stairs', { tex: { all: 'nether_bricks' }, shape: 'stairs', hardness: 2, tool: 'pickaxe', tier: 1, group: 'nether' }],
  ['Stone Slab', { tex: { all: 'smooth_stone' }, shape: 'slab', hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Oak Slab', { tex: { all: 'oak_planks' }, shape: 'slab', hardness: 2, tool: 'axe', group: 'building' }],
  ['Spruce Slab', { tex: { all: 'spruce_planks' }, shape: 'slab', hardness: 2, tool: 'axe', group: 'building' }],
  ['Jungle Slab', { tex: { all: 'jungle_planks' }, shape: 'slab', hardness: 2, tool: 'axe', group: 'building' }],
  ['Acacia Slab', { tex: { all: 'acacia_planks' }, shape: 'slab', hardness: 2, tool: 'axe', group: 'building' }],
  ['Dark Oak Slab', { tex: { all: 'dark_oak_planks' }, shape: 'slab', hardness: 2, tool: 'axe', group: 'building' }],
  ['Cobblestone Slab', { tex: { all: 'cobblestone' }, shape: 'slab', hardness: 2, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Sandstone Slab', { tex: { top: 'sandstone_top', side: 'sandstone_side', bottom: 'sandstone_top' }, shape: 'slab', hardness: 0.8, tool: 'pickaxe', tier: 1, group: 'building' }],
  ['Hay Block', { tex: { top: 'hay_top', side: 'hay_side', bottom: 'hay_top' }, hardness: 0.5, group: 'decor' }],
  ['Anvil', { tex: { all: 'anvil' }, shape: 'anvil', hardness: 3, tool: 'pickaxe', tier: 1, group: 'decor' }],
  ['Enchanting Table', { tex: { top: 'enchant_top', side: 'enchant_side', bottom: 'obsidian' }, hardness: 3, tool: 'pickaxe', tier: 1, group: 'decor' }],
  ['Jukebox', { tex: { top: 'jukebox_top', side: 'jukebox_side', bottom: 'jukebox_side' }, hardness: 2, tool: 'axe', group: 'decor' }],
  ['Note Block', { tex: { all: 'note_block' }, hardness: 2, tool: 'axe', group: 'decor' }],

  // ---- wool
  ['White Wool', { tex: { all: 'wool_white' }, hardness: 0.8, group: 'decor' }],
  ['Orange Wool', { tex: { all: 'wool_orange' }, hardness: 0.8, group: 'decor' }],
  ['Magenta Wool', { tex: { all: 'wool_magenta' }, hardness: 0.8, group: 'decor' }],
  ['Light Blue Wool', { tex: { all: 'wool_light_blue' }, hardness: 0.8, group: 'decor' }],
  ['Yellow Wool', { tex: { all: 'wool_yellow' }, hardness: 0.8, group: 'decor' }],
  ['Lime Wool', { tex: { all: 'wool_lime' }, hardness: 0.8, group: 'decor' }],
  ['Pink Wool', { tex: { all: 'wool_pink' }, hardness: 0.8, group: 'decor' }],
  ['Gray Wool', { tex: { all: 'wool_gray' }, hardness: 0.8, group: 'decor' }],
  ['Light Gray Wool', { tex: { all: 'wool_light_gray' }, hardness: 0.8, group: 'decor' }],
  ['Cyan Wool', { tex: { all: 'wool_cyan' }, hardness: 0.8, group: 'decor' }],
  ['Purple Wool', { tex: { all: 'wool_purple' }, hardness: 0.8, group: 'decor' }],
  ['Blue Wool', { tex: { all: 'wool_blue' }, hardness: 0.8, group: 'decor' }],
  ['Brown Wool', { tex: { all: 'wool_brown' }, hardness: 0.8, group: 'decor' }],
  ['Green Wool', { tex: { all: 'wool_green' }, hardness: 0.8, group: 'decor' }],
  ['Red Wool', { tex: { all: 'wool_red' }, hardness: 0.8, group: 'decor' }],
  ['Black Wool', { tex: { all: 'wool_black' }, hardness: 0.8, group: 'decor' }],

  // ---- nether
  ['Netherrack', { tex: { all: 'netherrack' }, hardness: 0.5, tool: 'pickaxe', group: 'nether' }],
  ['Soul Sand', { tex: { all: 'soul_sand' }, hardness: 0.6, tool: 'shovel', group: 'nether' }],
  ['Soul Soil', { tex: { all: 'soul_soil' }, hardness: 0.6, tool: 'shovel', group: 'nether' }],
  ['Glowstone', { tex: { all: 'glowstone' }, hardness: 0.4, light: 15, drop: 'glowstone_dust', dropCount: 3, group: 'nether' }],
  ['Magma Block', { tex: { all: 'magma' }, hardness: 0.5, tool: 'pickaxe', light: 3, group: 'nether' }],
  ['Basalt', { tex: { top: 'basalt_top', side: 'basalt_side', bottom: 'basalt_top' }, hardness: 1.2, tool: 'pickaxe', tier: 1, group: 'nether' }],
  ['Blackstone', { tex: { all: 'blackstone' }, hardness: 1.5, tool: 'pickaxe', tier: 1, group: 'nether' }],
  ['Nether Bricks', { tex: { all: 'nether_bricks' }, hardness: 2, tool: 'pickaxe', tier: 1, group: 'nether' }],
  ['Crimson Nylium', { tex: { top: 'crimson_nylium', side: 'netherrack', bottom: 'netherrack' }, hardness: 0.4, tool: 'pickaxe', drop: 'netherrack', group: 'nether' }],
  ['Crimson Stem', { tex: { top: 'crimson_stem_top', side: 'crimson_stem', bottom: 'crimson_stem_top' }, hardness: 2, tool: 'axe', group: 'nether' }],
  ['Crimson Planks', { tex: { all: 'crimson_planks' }, hardness: 2, tool: 'axe', group: 'nether' }],
  ['Warped Nylium', { tex: { top: 'warped_nylium', side: 'netherrack', bottom: 'netherrack' }, hardness: 0.4, tool: 'pickaxe', drop: 'netherrack', group: 'nether' }],
  ['Warped Stem', { tex: { top: 'warped_stem_top', side: 'warped_stem', bottom: 'warped_stem_top' }, hardness: 2, tool: 'axe', group: 'nether' }],
  ['Warped Planks', { tex: { all: 'warped_planks' }, hardness: 2, tool: 'axe', group: 'nether' }],
  ['Shroomlight', { tex: { all: 'shroomlight' }, hardness: 1, light: 15, group: 'nether' }],
  ['Nether Wart Block', { tex: { all: 'nether_wart_block' }, hardness: 1, group: 'nether' }],
  ['Obsidian', { tex: { all: 'obsidian' }, hardness: 4, tool: 'pickaxe', tier: 2, group: 'nether' }],
  ['Crying Obsidian', { tex: { all: 'crying_obsidian' }, hardness: 4, tool: 'pickaxe', tier: 2, group: 'nether' }],
  ['Ancient Debris', { tex: { top: 'ancient_debris_top', side: 'ancient_debris', bottom: 'ancient_debris_top' }, hardness: 5, tool: 'pickaxe', tier: 3, drop: 'netherite_scrap', group: 'nether' }],
  ['Nether Quartz Ore', { tex: { all: 'nether_quartz_ore' }, hardness: 3, tool: 'pickaxe', tier: 1, drop: 'quartz', group: 'nether' }],
  ['Nether Gold Ore', { tex: { all: 'nether_gold_ore' }, hardness: 3, tool: 'pickaxe', tier: 1, drop: 'gold_nugget', dropCount: 6, group: 'nether' }],
  ['Nether Portal', { tex: { all: 'portal' }, solid: false, transparent: true, hardness: Infinity, drop: null, noItem: true, light: 11, group: 'nether' }],
  // ---- the End
  ['End Stone', { tex: { all: 'end_stone' }, hardness: 3, tool: 'pickaxe', tier: 1, group: 'end' }],
  ['End Portal Frame', { tex: { top: 'end_portal_frame_top', side: 'end_portal_frame_side', bottom: 'end_stone' }, hardness: Infinity, drop: null, group: 'end' }],
  ['End Portal', { tex: { all: 'end_portal' }, solid: false, transparent: true, hardness: Infinity, drop: null, noItem: true, light: 11, group: 'end' }],
  ['End Portal Frame Eye', { tex: { top: 'end_portal_frame_eye', side: 'end_portal_frame_side', bottom: 'end_stone' }, hardness: Infinity, drop: null, noItem: true, group: 'end' }],
  ['End Stone Bricks', { tex: { all: 'end_stone_bricks' }, hardness: 3, tool: 'pickaxe', tier: 1, group: 'end' }],
  ['Purpur Block', { tex: { all: 'purpur_block' }, hardness: 1.5, tool: 'pickaxe', group: 'end' }],
  ['Purpur Pillar', { tex: { top: 'purpur_pillar_top', side: 'purpur_pillar', bottom: 'purpur_pillar_top' }, hardness: 1.5, tool: 'pickaxe', group: 'end' }],
  ['Chorus Plant', { tex: { all: 'chorus_plant' }, hardness: 0.4, drop: null, group: 'end' }],
  ['Chorus Flower', { tex: { all: 'chorus_flower' }, hardness: 0.4, drop: null, group: 'end' }],
  ['End Rod', { tex: { all: 'end_rod' }, shape: 'torch', solid: false, transparent: true, light: 14, hardness: 0.1, group: 'end' }],
  ['End Gateway', { tex: { all: 'end_gateway' }, solid: false, transparent: true, hardness: Infinity, drop: null, noItem: true, light: 15, group: 'end' }],
];

export const BLOCKS = {};
export const B = {};
DEFS.forEach(([name, def], id) => {
  const b = { id, name, ...def };
  BLOCKS[id] = b;
  B[name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')] = id;
});
B.AIR = 0;

export const isTransparent = (id) => {
  const b = BLOCKS[id];
  return !b || b.transparent === true || b.liquid === true;
};
export const isSolid = (id) => {
  const b = BLOCKS[id];
  return !!b && b.solid !== false && !b.liquid;
};
export const isLiquid = (id) => id !== 0 && !!BLOCKS[id] && BLOCKS[id].liquid === true;
export const isOpaqueCube = (id) => {
  const b = BLOCKS[id];
  if (!b) return false;
  if (b.transparent || b.liquid) return false;
  return !b.shape || b.shape === 'cube' || b.shape === 'anvil';
};

export function blockKey(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '_'); }

// ---------------------------------------------------------------- items
// Block items are generated; then the non-block items below are added.
export const ITEMS = {};

for (const b of Object.values(BLOCKS)) {
  if (b.noItem) continue;
  const key = blockKey(b.name);
  ITEMS[key] = { key, name: b.name, block: b.id, group: b.group || 'building', stack: 64 };
}

export const TIERS = {
  wooden:  { tier: 1, speed: 2, dmg: 1, color: '#a8814e', mat: 'oak_planks', label: 'Wooden' },
  stone:   { tier: 2, speed: 4, dmg: 2, color: '#8a8a8a', mat: 'cobblestone', label: 'Stone' },
  iron:    { tier: 3, speed: 6, dmg: 3, color: '#d8d8d8', mat: 'iron_ingot', label: 'Iron' },
  golden:  { tier: 2, speed: 9, dmg: 1, color: '#f2d14b', mat: 'gold_ingot', label: 'Golden' },
  diamond: { tier: 4, speed: 9, dmg: 4, color: '#5ff0e8', mat: 'diamond', label: 'Diamond' },
};
export const TOOL_TYPES = { pickaxe: 1, axe: 1.1, shovel: 1.1, sword: 1, hoe: 1 };

for (const [tk, T] of Object.entries(TIERS)) {
  for (const type of Object.keys(TOOL_TYPES)) {
    const key = tk + '_' + type;
    const dmg = type === 'sword' ? 4 + T.dmg : type === 'axe' ? 5 + T.dmg : 2 + T.dmg;
    ITEMS[key] = {
      key, name: T.label + ' ' + (type === 'axe' ? 'Axe' : type === 'sword' ? 'Sword' : type === 'hoe' ? 'Hoe' : type === 'shovel' ? 'Shovel' : 'Pickaxe'),
      tool: { type, tier: T.tier, speed: T.speed, dmg },
      icon: { shape: type, color: T.color, handle: type === 'sword' ? '#6b4f2d' : '#8a6a3f' },
      stack: 1, group: type === 'sword' || type === 'axe' ? 'combat' : 'tools',
    };
  }
}

export const ARMOR_SETS = {
  leather:  { label: 'Leather', colors: ['#a0653a', '#8d5730'], def: [1, 3, 2, 1], mat: 'leather' },
  chainmail:{ label: 'Chainmail', colors: ['#a7a7ad', '#8e8e95'], def: [2, 5, 4, 1], mat: 'iron_ingot' },
  iron:     { label: 'Iron', colors: ['#d8d8d8', '#bdbdbd'], def: [2, 6, 5, 2], mat: 'iron_ingot' },
  golden:   { label: 'Golden', colors: ['#f2d14b', '#d9b93c'], def: [2, 5, 3, 1], mat: 'gold_ingot' },
  diamond:  { label: 'Diamond', colors: ['#5ff0e8', '#3fc9c7'], def: [3, 8, 6, 3], mat: 'diamond' },
  netherite:{ label: 'Netherite', colors: ['#4a3a40', '#33272c'], def: [3, 8, 6, 3], mat: 'netherite_ingot' },
};
export const ARMOR_SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'];
const ARMOR_NAMES = { helmet: 'Helmet', chestplate: 'Chestplate', leggings: 'Leggings', boots: 'Boots' };
for (const [set, S] of Object.entries(ARMOR_SETS)) {
  ARMOR_SLOTS.forEach((slot, i) => {
    const key = set + '_' + slot;
    ITEMS[key] = {
      key, name: S.label + ' ' + ARMOR_NAMES[slot],
      armor: { slot, defense: S.def[i], set },
      icon: { shape: 'armor_' + slot, color: S.colors[0], dark: S.colors[1] },
      stack: 1, group: 'combat',
    };
  });
}

const extra = [
  // materials
  ['stick', 'Stick', { icon: { shape: 'stick', color: '#8a6a3f' }, group: 'materials' }],
  ['coal', 'Coal', { icon: { shape: 'gem', color: '#2b2b2b' }, group: 'materials', fuel: true }],
  ['charcoal', 'Charcoal', { icon: { shape: 'gem', color: '#3a3a3a' }, group: 'materials', fuel: true }],
  ['raw_iron', 'Raw Iron', { icon: { shape: 'raw', color: '#d9b49a' }, group: 'materials' }],
  ['iron_ingot', 'Iron Ingot', { icon: { shape: 'ingot', color: '#d8d8d8' }, group: 'materials' }],
  ['raw_copper', 'Raw Copper', { icon: { shape: 'raw', color: '#d08a63' }, group: 'materials' }],
  ['copper_ingot', 'Copper Ingot', { icon: { shape: 'ingot', color: '#e07a4b' }, group: 'materials' }],
  ['raw_gold', 'Raw Gold', { icon: { shape: 'raw', color: '#f0cf7a' }, group: 'materials' }],
  ['gold_ingot', 'Gold Ingot', { icon: { shape: 'ingot', color: '#f2d14b' }, group: 'materials' }],
  ['gold_nugget', 'Gold Nugget', { icon: { shape: 'nugget', color: '#f2d14b' }, group: 'materials' }],
  ['diamond', 'Diamond', { icon: { shape: 'gem', color: '#5ff0e8' }, group: 'materials' }],
  ['emerald', 'Emerald', { icon: { shape: 'gem', color: '#3fd66a' }, group: 'materials' }],
  ['lapis_lazuli', 'Lapis Lazuli', { icon: { shape: 'gem', color: '#2a4bd0' }, group: 'materials' }],
  ['redstone', 'Redstone', { icon: { shape: 'dust', color: '#d02020' }, group: 'materials' }],
  ['quartz', 'Nether Quartz', { icon: { shape: 'gem', color: '#efece3' }, group: 'materials' }],
  ['glowstone_dust', 'Glowstone Dust', { icon: { shape: 'dust', color: '#ffe08a' }, group: 'materials' }],
  ['flint', 'Flint', { icon: { shape: 'gem', color: '#3f3f46' }, group: 'materials' }],
  ['clay_ball', 'Clay Ball', { icon: { shape: 'ball', color: '#a8a8b8' }, group: 'materials' }],
  ['brick', 'Brick', { icon: { shape: 'ingot', color: '#a4553c' }, group: 'materials' }],
  ['snowball', 'Snowball', { icon: { shape: 'ball', color: '#f4f9ff' }, group: 'materials', stack: 16 }],
  ['sugar', 'Sugar', { icon: { shape: 'dust', color: '#f4f4f4' }, group: 'materials' }],
  ['paper', 'Paper', { icon: { shape: 'paper', color: '#f4f1e6' }, group: 'materials' }],
  ['book', 'Book', { icon: { shape: 'book', color: '#8a4a2a' }, group: 'materials' }],
  ['string', 'String', { icon: { shape: 'string', color: '#f0efe6' }, group: 'materials' }],
  ['feather', 'Feather', { icon: { shape: 'feather', color: '#f4f1e6' }, group: 'materials' }],
  ['leather', 'Leather', { icon: { shape: 'leather', color: '#a0653a' }, group: 'materials' }],
  ['bone', 'Bone', { icon: { shape: 'bone', color: '#efeade' }, group: 'materials' }],
  ['gunpowder', 'Gunpowder', { icon: { shape: 'dust', color: '#6b6b6b' }, group: 'materials' }],
  ['slime_ball', 'Slimeball', { icon: { shape: 'ball', color: '#7fc96b' }, group: 'materials' }],
  ['spider_eye', 'Spider Eye', { icon: { shape: 'ball', color: '#8a2b3a' }, group: 'materials' }],
  ['ender_pearl', 'Ender Pearl', { icon: { shape: 'ball', color: '#1f8f7a' }, group: 'materials', stack: 16 }],
  ['blaze_rod', 'Blaze Rod', { icon: { shape: 'rod', color: '#f2c43c' }, group: 'materials' }],
  ['ghast_tear', 'Ghast Tear', { icon: { shape: 'gem', color: '#dfe9ef' }, group: 'materials' }],
  ['magma_cream', 'Magma Cream', { icon: { shape: 'ball', color: '#d4520f' }, group: 'materials' }],
  ['nether_wart', 'Nether Wart', { icon: { shape: 'ball', color: '#7a1f2a' }, group: 'materials' }],
  ['blaze_powder', 'Blaze Powder', { icon: { shape: 'dust', color: '#f2a33c' }, group: 'materials' }],
  ['eye_of_ender', 'Eye of Ender', { icon: { shape: 'eye', color: '#3fd6c0' }, group: 'materials', stack: 16 }],
  ['netherite_scrap', 'Netherite Scrap', { icon: { shape: 'ingot', color: '#6b4a3a' }, group: 'materials' }],
  ['netherite_ingot', 'Netherite Ingot', { icon: { shape: 'ingot', color: '#4a3a40' }, group: 'materials' }],
  ['wheat_seeds', 'Wheat Seeds', { icon: { shape: 'seeds', color: '#8fc45a' }, group: 'materials' }],
  ['wheat', 'Wheat', { icon: { shape: 'wheat', color: '#d8c25a' }, group: 'materials' }],
  ['arrow', 'Arrow', { icon: { shape: 'arrow', color: '#d8d8d8' }, group: 'combat', stack: 64 }],
  ['bow', 'Bow', { icon: { shape: 'bow', color: '#8a6a3f' }, stack: 1, group: 'combat', tool: { type: 'bow', tier: 1, speed: 1, dmg: 4 } }],
  ['shears', 'Shears', { icon: { shape: 'shears', color: '#d8d8d8' }, stack: 1, group: 'tools' }],
  ['flint_and_steel', 'Flint and Steel', { icon: { shape: 'flint_and_steel', color: '#d8d8d8' }, stack: 1, group: 'tools', ignite: true }],
  ['elytra', 'Elytra', { icon: { shape: 'elytra', color: '#8a8a8a', dark: '#5a5a5a' }, armor: { slot: 'chestplate', defense: 0, set: 'elytra', glider: true }, stack: 1, group: 'combat' }],

  // food
  ['chorus_fruit', 'Chorus Fruit', { icon: { shape: 'apple', color: '#a06bb8' }, food: { hunger: 4 }, group: 'food' }],
  ['apple', 'Apple', { icon: { shape: 'apple', color: '#d0322f' }, food: { hunger: 4 }, group: 'food' }],
  ['golden_apple', 'Golden Apple', { icon: { shape: 'apple', color: '#f2d14b' }, food: { hunger: 8, heal: 4 }, group: 'food', stack: 16 }],
  ['bread', 'Bread', { icon: { shape: 'bread', color: '#c98a4b' }, food: { hunger: 5 }, group: 'food' }],
  ['cookie', 'Cookie', { icon: { shape: 'cookie', color: '#b06a3a' }, food: { hunger: 2 }, group: 'food' }],
  ['pumpkin_pie', 'Pumpkin Pie', { icon: { shape: 'pie', color: '#d99a4a' }, food: { hunger: 6 }, group: 'food' }],
  ['raw_beef', 'Raw Beef', { icon: { shape: 'meat', color: '#e88b94', cooked: false }, food: { hunger: 3 }, group: 'food' }],
  ['cooked_beef', 'Steak', { icon: { shape: 'meat', color: '#8d5524', cooked: true }, food: { hunger: 8 }, group: 'food' }],
  ['raw_porkchop', 'Raw Porkchop', { icon: { shape: 'meat', color: '#f0a0a0', cooked: false }, food: { hunger: 3 }, group: 'food' }],
  ['cooked_porkchop', 'Cooked Porkchop', { icon: { shape: 'meat', color: '#b07040', cooked: true }, food: { hunger: 8 }, group: 'food' }],
  ['raw_chicken', 'Raw Chicken', { icon: { shape: 'meat', color: '#efc8b0', cooked: false }, food: { hunger: 2 }, group: 'food' }],
  ['cooked_chicken', 'Cooked Chicken', { icon: { shape: 'meat', color: '#b0703f', cooked: true }, food: { hunger: 6 }, group: 'food' }],
  ['raw_mutton', 'Raw Mutton', { icon: { shape: 'meat', color: '#e88b94', cooked: false }, food: { hunger: 2 }, group: 'food' }],
  ['cooked_mutton', 'Cooked Mutton', { icon: { shape: 'meat', color: '#8d5524', cooked: true }, food: { hunger: 6 }, group: 'food' }],
  ['raw_rabbit', 'Raw Rabbit', { icon: { shape: 'meat', color: '#e8a0a8', cooked: false }, food: { hunger: 3 }, group: 'food' }],
  ['cooked_rabbit', 'Cooked Rabbit', { icon: { shape: 'meat', color: '#8d5524', cooked: true }, food: { hunger: 5 }, group: 'food' }],
  ['rotten_flesh', 'Rotten Flesh', { icon: { shape: 'meat', color: '#6b7b3a', cooked: false }, food: { hunger: 1 }, group: 'food' }],
  ['carrot', 'Carrot', { icon: { shape: 'carrot', color: '#e88a2a' }, food: { hunger: 3 }, group: 'food' }],
  ['potato', 'Potato', { icon: { shape: 'potato', color: '#c8a050' }, food: { hunger: 1 }, group: 'food' }],
  ['baked_potato', 'Baked Potato', { icon: { shape: 'potato', color: '#b8803a' }, food: { hunger: 6 }, group: 'food' }],
  ['beetroot', 'Beetroot', { icon: { shape: 'carrot', color: '#8a2b3a' }, food: { hunger: 3 }, group: 'food' }],
  ['melon_slice', 'Melon Slice', { icon: { shape: 'melon_slice', color: '#3fa34a' }, food: { hunger: 2 }, group: 'food' }],
  ['mushroom_stew', 'Mushroom Stew', { icon: { shape: 'stew', color: '#c08a5a' }, food: { hunger: 4 }, group: 'food', stack: 1 }],
];
for (const [key, name, def] of extra) ITEMS[key] = { key, name, stack: 64, ...def };

// aliases used by world gen / mobs

export function itemName(key) { return (ITEMS[key] && ITEMS[key].name) || key; }
export function maxStack(key) { return (ITEMS[key] && ITEMS[key].stack) || 64; }
export const ARMOR_DEF = (key) => (ITEMS[key] && ITEMS[key].armor && ITEMS[key].armor.defense) || 0;

// Creative inventory groups in display order
export const CREATIVE_TABS = [
  { id: 'building', label: 'Building Blocks' },
  { id: 'natural', label: 'Natural' },
  { id: 'decor', label: 'Decoration' },
  { id: 'nether', label: 'Nether' },
  { id: 'end', label: 'The End' },
  { id: 'tools', label: 'Tools' },
  { id: 'combat', label: 'Combat' },
  { id: 'food', label: 'Food' },
  { id: 'materials', label: 'Ingredients' },
];

// ---------------------------------------------------------------- recipes
// pattern rows + key: char -> item key ('planks' means any plank type)
const PLANK_KEYS = ['oak_planks', 'birch_planks', 'spruce_planks', 'jungle_planks', 'acacia_planks', 'dark_oak_planks'];
export const RECIPES = [
  // wood and basics
  ...['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak'].map((w) => ({ out: [w + '_planks', 4], pattern: ['L'], key: { L: w + '_log' } })),
  { out: ['stick', 4], pattern: ['#', '#'], key: { '#': 'planks' } },
  { out: ['crafting_table', 1], pattern: ['##', '##'], key: { '#': 'planks' } },
  { out: ['chest', 1], pattern: ['###', '# #', '###'], key: { '#': 'planks' } },
  { out: ['furnace', 1], pattern: ['CCC', 'C C', 'CCC'], key: { C: 'cobblestone' } },
  { out: ['torch', 4], pattern: ['c', 's'], key: { c: 'coal', s: 'stick' } },
  { out: ['torch', 4], pattern: ['c', 's'], key: { c: 'charcoal', s: 'stick' } },
  { out: ['lantern', 1], pattern: ['NNN', 'NTN', 'NNN'], key: { N: 'iron_ingot', T: 'torch' } },
  { out: ['stone_bricks', 4], pattern: ['SS', 'SS'], key: { S: 'stone' } },
  { out: ['mossy_stone_bricks', 1], pattern: ['SB', 'BS'], key: { S: 'stone_bricks', B: 'vine' } },
  { out: ['bricks', 1], pattern: ['BB', 'BB'], key: { B: 'brick' } },
  { out: ['quartz_block', 1], pattern: ['QQ', 'QQ'], key: { Q: 'quartz' } },
  { out: ['glass_pane', 16], pattern: ['GGG', 'GGG'], key: { G: 'glass' } },
  { out: ['ladder', 3], pattern: ['S S', 'SSS', 'S S'], key: { S: 'stick' } },
  { out: ['oak_fence', 3], pattern: ['#S#', '#S#'], key: { '#': 'planks', S: 'stick' } },
  { out: ['oak_stairs', 4], pattern: ['#  ', '## ', '###'], key: { '#': 'planks' } },
  { out: ['stone_stairs', 4], pattern: ['#  ', '## ', '###'], key: { '#': 'stone' } },
  { out: ['cobblestone_stairs', 4], pattern: ['#  ', '## ', '###'], key: { '#': 'cobblestone' } },
  { out: ['sandstone_stairs', 4], pattern: ['#  ', '## ', '###'], key: { '#': 'sandstone' } },
  { out: ['brick_stairs', 4], pattern: ['#  ', '## ', '###'], key: { '#': 'bricks' } },
  { out: ['nether_brick_stairs', 4], pattern: ['#  ', '## ', '###'], key: { '#': 'nether_bricks' } },
  { out: ['stone_slab', 6], pattern: ['###'], key: { '#': 'smooth_stone' } },
  { out: ['oak_slab', 6], pattern: ['###'], key: { '#': 'oak_planks' } },
  { out: ['cobblestone_slab', 6], pattern: ['###'], key: { '#': 'cobblestone' } },
  { out: ['sandstone_slab', 6], pattern: ['###'], key: { '#': 'sandstone' } },
  { out: ['smooth_stone', 1], pattern: ['SS', 'SS'], key: { S: 'stone' } },
  { out: ['bookshelf', 1], pattern: ['###', 'BBB', '###'], key: { '#': 'planks', B: 'book' } },
  { out: ['paper', 3], pattern: ['SSS'], key: { S: 'sugar_cane' } },
  { out: ['book', 1], pattern: ['PPP', ' L '], key: { P: 'paper', L: 'leather' } },
  { out: ['barrel', 1], pattern: ['#S#', '# #', '#S#'], key: { '#': 'planks', S: 'oak_slab' } },
  { out: ['hay_block', 1], pattern: ['WWW', 'WWW', 'WWW'], key: { W: 'wheat' } },
  { out: ['white_wool', 1], pattern: ['SS', 'SS'], key: { S: 'string' } },
  { out: ['jukebox', 1], pattern: ['###', '#D#', '###'], key: { '#': 'planks', D: 'diamond' } },
  { out: ['note_block', 1], pattern: ['###', '#R#', '###'], key: { '#': 'planks', R: 'redstone' } },
  { out: ['enchanting_table', 1], pattern: [' B ', 'DOD', 'OOO'], key: { B: 'book', D: 'diamond', O: 'obsidian' } },
  { out: ['anvil', 1], pattern: ['III', ' I ', 'III'], key: { I: 'iron_ingot' } },
  { out: ['shears', 1], pattern: [' I', 'I '], key: { I: 'iron_ingot' } },
  { out: ['flint_and_steel', 1], pattern: ['I ', ' F'], key: { I: 'iron_ingot', F: 'flint' } },

  // tools
  ...Object.entries(TIERS).flatMap(([tk, T]) => [
    { out: [tk + '_pickaxe', 1], pattern: ['###', ' s ', ' s '], key: { '#': T.mat, s: 'stick' } },
    { out: [tk + '_axe', 1], pattern: ['##', '#s', ' s'], key: { '#': T.mat, s: 'stick' } },
    { out: [tk + '_shovel', 1], pattern: ['#', 's', 's'], key: { '#': T.mat, s: 'stick' } },
    { out: [tk + '_sword', 1], pattern: ['#', '#', 's'], key: { '#': T.mat, s: 'stick' } },
    { out: [tk + '_hoe', 1], pattern: ['##', ' s', ' s'], key: { '#': T.mat, s: 'stick' } },
  ]),

  // armor
  ...Object.entries(ARMOR_SETS).flatMap(([set, S]) => [
    { out: [set + '_helmet', 1], pattern: ['###', '# #'], key: { '#': S.mat } },
    { out: [set + '_chestplate', 1], pattern: ['# #', '###', '###'], key: { '#': S.mat } },
    { out: [set + '_leggings', 1], pattern: ['###', '# #', '# #'], key: { '#': S.mat } },
    { out: [set + '_boots', 1], pattern: ['# #', '# #'], key: { '#': S.mat } },
  ]),

  // combat / food / misc
  { out: ['bow', 1], pattern: [' S#', 'S #', ' S#'], key: { S: 'string', '#': 'stick' } },
  { out: ['arrow', 4], pattern: ['F', 'S', 'E'], key: { F: 'flint', S: 'stick', E: 'feather' } },
  { out: ['bread', 1], pattern: ['WWW'], key: { W: 'wheat' } },
  { out: ['cookie', 8], pattern: ['WSW'], key: { W: 'wheat', S: 'sugar' } },
  { out: ['pumpkin_pie', 1], pattern: ['PSW'], key: { P: 'pumpkin', S: 'sugar', W: 'wheat' } },
  { out: ['golden_apple', 1], pattern: ['GGG', 'GAG', 'GGG'], key: { G: 'gold_ingot', A: 'apple' } },
  { out: ['mushroom_stew', 1], pattern: ['R B', ' S '], key: { R: 'red_mushroom', B: 'brown_mushroom', S: 'stick' } },
  { out: ['sugar', 1], pattern: ['S'], key: { S: 'sugar_cane' } },
  { out: ['blaze_powder', 2], pattern: ['B'], key: { B: 'blaze_rod' } },
  { out: ['eye_of_ender', 1], pattern: ['EP'], key: { E: 'ender_pearl', P: 'blaze_powder' } },
  { out: ['netherite_ingot', 1], pattern: ['SGS', 'GGG', 'SGS'], key: { S: 'netherite_scrap', G: 'gold_ingot' } },
];

// Smelting recipes: input item -> output item
export const SMELTING = {
  raw_iron: 'iron_ingot',
  raw_copper: 'copper_ingot',
  raw_gold: 'gold_ingot',
  iron_ore: 'iron_ingot',
  copper_ore: 'copper_ingot',
  gold_ore: 'gold_ingot',
  sand: 'glass',
  red_sand: 'glass',
  cobblestone: 'stone',
  stone: 'smooth_stone',
  clay_ball: 'brick',
  oak_log: 'charcoal',
  birch_log: 'charcoal',
  spruce_log: 'charcoal',
  jungle_log: 'charcoal',
  acacia_log: 'charcoal',
  dark_oak_log: 'charcoal',
  raw_beef: 'cooked_beef',
  raw_porkchop: 'cooked_porkchop',
  raw_chicken: 'cooked_chicken',
  raw_mutton: 'cooked_mutton',
  raw_rabbit: 'cooked_rabbit',
  potato: 'baked_potato',
  netherrack: 'nether_bricks',
  ancient_debris: 'netherite_scrap',
};

function matchesKey(itemKey, want) {
  if (want === 'planks') return PLANK_KEYS.includes(itemKey);
  return itemKey === want;
}
function trim(grid, size) {
  let minR = size, maxR = -1, minC = size, maxC = -1;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (grid[r * size + c]) {
      if (r < minR) minR = r; if (r > maxR) maxR = r;
      if (c < minC) minC = c; if (c > maxC) maxC = c;
    }
  }
  if (maxR < 0) return null;
  const rows = [];
  for (let r = minR; r <= maxR; r++) {
    const row = [];
    for (let c = minC; c <= maxC; c++) row.push(grid[r * size + c]);
    rows.push(row);
  }
  return rows;
}
function patternMatches(cells, pattern, key, mirrored) {
  if (cells.length !== pattern.length) return false;
  for (let r = 0; r < pattern.length; r++) {
    if (cells[r].length !== pattern[r].length) return false;
    for (let c = 0; c < pattern[r].length; c++) {
      const ch = pattern[r][c];
      const idx = mirrored ? cells[r].length - 1 - c : c;
      const cell = cells[r][idx];
      if (ch === ' ') { if (cell) return false; }
      else {
        if (!cell) return false;
        if (!matchesKey(cell.key, key[ch])) return false;
      }
    }
  }
  return true;
}

export function craftResult(grid, size) {
  const cells = trim(grid, size);
  if (!cells) return null;
  for (const r of RECIPES) {
    if (patternMatches(cells, r.pattern, r.key, false)) return { item: r.out[0], count: r.out[1] };
    if (patternMatches(cells, r.pattern, r.key, true)) return { item: r.out[0], count: r.out[1] };
  }
  return null;
}
