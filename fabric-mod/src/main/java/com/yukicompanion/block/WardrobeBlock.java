package com.yukicompanion.block;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.screen.WardrobeScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.block.enums.DoubleBlockHalf;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.item.ItemStack;
import net.minecraft.network.PacketByteBuf;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.state.StateManager;
import net.minecraft.state.property.EnumProperty;
import net.minecraft.state.property.Properties;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;
import net.minecraft.world.WorldAccess;
import net.minecraft.world.WorldView;
import org.jetbrains.annotations.Nullable;

import java.util.Comparator;
import java.util.List;

/**
 * 2-block-tall interactive Wardrobe block (DoubleBlockHalf.LOWER / UPPER).
 * Right-clicking either half opens the full-body Wardrobe GUI where players
 * customize outfits & underwear for both Yuki and Sarah (Сара).
 */
public class WardrobeBlock extends HorizontalFacingBlock {
    public static final EnumProperty<DoubleBlockHalf> HALF = Properties.DOUBLE_BLOCK_HALF;

    private static final VoxelShape SHAPE_NORTH = Block.createCuboidShape(0.5, 0.0, 2.0, 15.5, 16.0, 15.0);
    private static final VoxelShape SHAPE_SOUTH = Block.createCuboidShape(0.5, 0.0, 1.0, 15.5, 16.0, 14.0);
    private static final VoxelShape SHAPE_WEST = Block.createCuboidShape(2.0, 0.0, 0.5, 15.0, 16.0, 15.5);
    private static final VoxelShape SHAPE_EAST = Block.createCuboidShape(1.0, 0.0, 0.5, 14.0, 16.0, 15.5);

    public WardrobeBlock(Settings settings) {
        super(settings);
        this.setDefaultState(this.stateManager.getDefaultState()
                .with(FACING, Direction.NORTH)
                .with(HALF, DoubleBlockHalf.LOWER));
    }

    @Override
    protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
        builder.add(FACING, HALF);
    }

    @Override
    public VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
        return switch (state.get(FACING)) {
            case SOUTH -> SHAPE_SOUTH;
            case WEST -> SHAPE_WEST;
            case EAST -> SHAPE_EAST;
            default -> SHAPE_NORTH;
        };
    }

    @Nullable
    @Override
    public BlockState getPlacementState(ItemPlacementContext ctx) {
        BlockPos pos = ctx.getBlockPos();
        World world = ctx.getWorld();
        if (pos.getY() < world.getTopY() - 1 && world.getBlockState(pos.up()).canReplace(ctx)) {
            return this.getDefaultState()
                    .with(FACING, ctx.getHorizontalPlayerFacing().getOpposite())
                    .with(HALF, DoubleBlockHalf.LOWER);
        }
        return null;
    }

    @Override
    public void onPlaced(World world, BlockPos pos, BlockState state, @Nullable LivingEntity placer, ItemStack itemStack) {
        if (!world.isClient) {
            world.setBlockState(pos.up(), state.with(HALF, DoubleBlockHalf.UPPER), Block.NOTIFY_ALL);
        }
    }

    @Override
    public BlockState getStateForNeighborUpdate(BlockState state, Direction direction, BlockState neighborState,
                                                WorldAccess world, BlockPos pos, BlockPos neighborPos) {
        DoubleBlockHalf half = state.get(HALF);
        if (direction.getAxis() == Direction.Axis.Y && (half == DoubleBlockHalf.LOWER) == (direction == Direction.UP)) {
            if (neighborState.isOf(this) && neighborState.get(HALF) != half) {
                return state.with(FACING, neighborState.get(FACING));
            }
            return Blocks.AIR.getDefaultState();
        }
        return super.getStateForNeighborUpdate(state, direction, neighborState, world, pos, neighborPos);
    }

    @Override
    public boolean canPlaceAt(BlockState state, WorldView world, BlockPos pos) {
        if (state.get(HALF) == DoubleBlockHalf.UPPER) {
            BlockState below = world.getBlockState(pos.down());
            return below.isOf(this) && below.get(HALF) == DoubleBlockHalf.LOWER;
        }
        return super.canPlaceAt(state, world, pos);
    }

    @Override
    public void onBreak(World world, BlockPos pos, BlockState state, PlayerEntity player) {
        if (!world.isClient) {
            DoubleBlockHalf half = state.get(HALF);
            BlockPos other = half == DoubleBlockHalf.LOWER ? pos.up() : pos.down();
            BlockState otherState = world.getBlockState(other);
            if (otherState.isOf(this) && otherState.get(HALF) != half) {
                world.setBlockState(other, Blocks.AIR.getDefaultState(), Block.NOTIFY_ALL | Block.SKIP_DROPS);
                world.syncWorldEvent(player, 2001, other, Block.getRawIdFromState(otherState));
            }
        }
        super.onBreak(world, pos, state, player);
    }

    @Override
    public ActionResult onUse(BlockState state, World world, BlockPos pos, PlayerEntity player,
                              Hand hand, BlockHitResult hit) {
        if (world.isClient) return ActionResult.SUCCESS;

        Box search = new Box(pos).expand(24.0);
        List<YukiEntity> companions = world.getEntitiesByClass(YukiEntity.class, search, LivingEntity::isAlive);
        companions.sort(Comparator.comparingDouble(e -> e.squaredDistanceTo(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5)));

        int[] ids = {-1, -1, -1, -1}; // 0=Yuki, 1=Sarah, 2=Hana, 3=Luna
        boolean any = false;
        for (YukiEntity e : companions) {
            int v = Math.max(0, Math.min(3, e.getVariantId()));
            if (ids[v] < 0) {
                ids[v] = e.getId();
                any = true;
            }
        }

        if (!any) {
            player.sendMessage(Text.literal("Рядом нет ни одной компаньонки — позови их ближе к шкафчику!"), true);
            return ActionResult.CONSUME;
        }

        final int[] fIds = ids;
        player.openHandledScreen(new ExtendedScreenHandlerFactory() {
            @Override
            public void writeScreenOpeningData(ServerPlayerEntity serverPlayer, PacketByteBuf buf) {
                for (int i = 0; i < 4; i++) {
                    buf.writeInt(fIds[i]);
                }
            }

            @Override
            public Text getDisplayName() {
                return Text.literal("Шкафчик");
            }

            @Override
            public ScreenHandler createMenu(int syncId, PlayerInventory inv, PlayerEntity p) {
                YukiEntity[] arr = new YukiEntity[4];
                for (int i = 0; i < 4; i++) {
                    arr[i] = fIds[i] >= 0 && world.getEntityById(fIds[i]) instanceof YukiEntity ye ? ye : null;
                }
                return new WardrobeScreenHandler(syncId, inv, arr[0], arr[1], arr[2], arr[3]);
            }
        });
        return ActionResult.CONSUME;
    }
}
