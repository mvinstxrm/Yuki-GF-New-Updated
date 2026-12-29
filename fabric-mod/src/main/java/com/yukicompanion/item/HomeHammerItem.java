package com.yukicompanion.item;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.DoorBlock;
import net.minecraft.block.FenceBlock;
import net.minecraft.block.FenceGateBlock;
import net.minecraft.block.PaneBlock;
import net.minecraft.block.TrapdoorBlock;
import net.minecraft.block.WallBlock;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsageContext;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.world.World;

import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.List;
import java.util.Queue;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Home Hammer: right-click inside the center of a house to automatically measure
 * exact enclosed interior dimensions via bounded BFS flood-fill (walls, doors,
 * trapdoors, panes, fences & roof required). Saves exact bounds on companions and
 * renders a particle outline matching the detected room box.
 */
public class HomeHammerItem extends Item {
    private static final int MAX_HORIZ_RADIUS = 20;
    private static final int MAX_CEILING_HEIGHT = 14;
    private static final int MAX_FLOOR_DROP = 6;
    private static final int MAX_COLUMNS = 1200;

    public HomeHammerItem(Settings settings) {
        super(settings);
    }

    @Override
    public ActionResult useOnBlock(ItemUsageContext ctx) {
        World world = ctx.getWorld();
        PlayerEntity player = ctx.getPlayer();
        if (world.isClient || player == null) return ActionResult.SUCCESS;

        BlockPos start = ctx.getBlockPos().offset(ctx.getSide());
        if (isBoundary(world, start)) {
            start = ctx.getBlockPos().up();
        }
        if (isBoundary(world, start)) {
            start = player.getBlockPos();
        }
        detectAndAssignHome((ServerWorld) world, player, start);
        return ActionResult.SUCCESS;
    }

    @Override
    public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
        ItemStack stack = user.getStackInHand(hand);
        if (!world.isClient) {
            detectAndAssignHome((ServerWorld) world, user, user.getBlockPos());
        }
        return TypedActionResult.success(stack, world.isClient);
    }

    private static boolean isBoundary(World world, BlockPos pos) {
        BlockState state = world.getBlockState(pos);
        if (state.isAir()) return false;
        Block b = state.getBlock();
        if (b instanceof DoorBlock || b instanceof TrapdoorBlock || b instanceof FenceGateBlock
                || b instanceof PaneBlock || b instanceof FenceBlock || b instanceof WallBlock) {
            return true;
        }
        return Block.isShapeFullCube(state.getCollisionShape(world, pos));
    }

    private static int findFloorY(World world, int x, int startY, int z) {
        for (int dy = 0; dy <= MAX_FLOOR_DROP; dy++) {
            BlockPos check = new BlockPos(x, startY - dy, z);
            BlockState below = world.getBlockState(check.down());
            if (!isBoundary(world, check) && !below.isAir()
                    && !below.getCollisionShape(world, check.down()).isEmpty()) {
                return check.getY();
            }
        }
        return Integer.MIN_VALUE;
    }

    private static int findCeilingY(World world, int x, int startY, int z) {
        for (int dy = 1; dy <= MAX_CEILING_HEIGHT; dy++) {
            BlockPos check = new BlockPos(x, startY + dy, z);
            BlockState state = world.getBlockState(check);
            if (!state.isAir() && (isBoundary(world, check)
                    || !state.getCollisionShape(world, check).isEmpty())) {
                return check.getY() - 1;
            }
        }
        return Integer.MIN_VALUE;
    }

    private void detectAndAssignHome(ServerWorld world, PlayerEntity player, BlockPos clickAir) {
        int floorY = findFloorY(world, clickAir.getX(), clickAir.getY(), clickAir.getZ());
        if (floorY == Integer.MIN_VALUE) {
            player.sendMessage(Text.literal("§cПол не найден под этой точкой. Встаньте внутри дома."), true);
            return;
        }

        int originX = clickAir.getX();
        int originZ = clickAir.getZ();
        int minX = originX, maxX = originX;
        int minZ = originZ, maxZ = originZ;
        int minY = floorY, maxY = floorY;

        Queue<Long> queue = new ArrayDeque<>();
        Set<Long> visited = new HashSet<>();
        long startKey = packXZ(originX, originZ);
        queue.add(startKey);
        visited.add(startKey);

        String failReason = null;
        while (!queue.isEmpty()) {
            long key = queue.poll();
            int x = unpackX(key);
            int z = unpackZ(key);

            if (Math.abs(x - originX) >= MAX_HORIZ_RADIUS || Math.abs(z - originZ) >= MAX_HORIZ_RADIUS) {
                failReason = "стена слишком далеко (> " + MAX_HORIZ_RADIUS + " бл.) — дом не замкнут";
                break;
            }
            if (visited.size() > MAX_COLUMNS) {
                failReason = "помещение слишком большое или есть открытый проём";
                break;
            }

            // Verify there is a real roof above this interior column
            int ceilY = findCeilingY(world, x, floorY, z);
            if (ceilY == Integer.MIN_VALUE) {
                failReason = "не найдена крыша над точкой (" + x + ", " + z + ")";
                break;
            }

            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (z < minZ) minZ = z;
            if (z > maxZ) maxZ = z;
            if (ceilY > maxY) maxY = ceilY;

            // Expand to 4 horizontal neighbors at interior height (floorY or floorY+1)
            for (Direction dir : Direction.Type.HORIZONTAL) {
                int nx = x + dir.getOffsetX();
                int nz = z + dir.getOffsetZ();
                long nKey = packXZ(nx, nz);
                if (visited.contains(nKey)) continue;
                boolean blocked = isBoundary(world, new BlockPos(nx, floorY, nz))
                        || isBoundary(world, new BlockPos(nx, floorY + 1, nz));
                if (!blocked) {
                    visited.add(nKey);
                    queue.add(nKey);
                }
            }
        }

        if (failReason != null) {
            player.sendMessage(Text.literal("§cДом не задан: " + failReason + "."), false);
            world.playSound(null, clickAir, SoundEvents.BLOCK_NOTE_BLOCK_BASS.value(), SoundCategory.PLAYERS, 0.7F, 0.65F);
            return;
        }

        int sx = maxX - minX + 1;
        int sz = maxZ - minZ + 1;
        int sy = Math.max(2, maxY - minY + 1);

        // Assign to all nearby / owned companions within 36 blocks
        List<YukiEntity> companions = world.getEntitiesByClass(
                YukiEntity.class,
                player.getBoundingBox().expand(36.0D, 16.0D, 36.0D),
                e -> e.isAlive() && (!e.isTamed() || e.isOwner(player))
        );
        if (companions.isEmpty()) {
            player.sendMessage(Text.literal("§eКомната определена: " + sx + "×" + sz + "×" + sy + " бл., но рядом нет девушек."), false);
        } else {
            for (YukiEntity yuki : companions) {
                yuki.setHomeBounds(minX, minY, minZ, maxX, minY + sy - 1, maxZ);
            }
            String names = companions.stream().map(e -> e.getDisplayName().getString()).collect(Collectors.joining(", "));
            player.sendMessage(Text.literal("§aДом задан: §f" + sx + "×" + sz + "×" + sy + " бл. §7(" + names + ")"), false);
        }

        spawnBoundsParticles(world, minX, minY, minZ, maxX + 1, minY + sy, maxZ + 1);
        world.playSound(null, clickAir, SoundEvents.BLOCK_ANVIL_USE, SoundCategory.PLAYERS, 0.55F, 1.35F);
    }

    private static void spawnBoundsParticles(ServerWorld world, int x0, int y0, int z0, int x1, int y1, int z1) {
        double step = 0.5D;
        for (double x = x0; x <= x1; x += step) {
            world.spawnParticles(ParticleTypes.END_ROD, x, y0 + 0.15, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x, y0 + 0.15, z1, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x, y1 - 0.15, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x, y1 - 0.15, z1, 1, 0, 0, 0, 0);
        }
        for (double z = z0; z <= z1; z += step) {
            world.spawnParticles(ParticleTypes.END_ROD, x0, y0 + 0.15, z, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x1, y0 + 0.15, z, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x0, y1 - 0.15, z, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x1, y1 - 0.15, z, 1, 0, 0, 0, 0);
        }
        for (double y = y0; y <= y1; y += step) {
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x0, y, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x1, y, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x0, y, z1, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x1, y, z1, 1, 0, 0, 0, 0);
        }
    }

    private static long packXZ(int x, int z) {
        return (((long) x) << 32) | (z & 0xFFFFFFFFL);
    }

    private static int unpackX(long key) {
        return (int) (key >> 32);
    }

    private static int unpackZ(long key) {
        return (int) key;
    }
}
