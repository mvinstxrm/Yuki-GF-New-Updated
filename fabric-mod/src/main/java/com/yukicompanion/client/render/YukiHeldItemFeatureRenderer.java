package com.yukicompanion.client.render;

import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.item.HeldItemRenderer;
import net.minecraft.client.render.model.json.ModelTransformationMode;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ToolItem;
import net.minecraft.util.Arm;
import net.minecraft.util.math.RotationAxis;

/**
 * Custom compact held-item renderer tailored to Yuki's slender 1.70 m sculpted rig.
 * Properly converts Three.js hand space (+Y up, +Z forward) into vanilla BipedEntityModel
 * arm space (+Y down, -Z forward) via scale(1, -1, -1) BEFORE applying vanilla's
 * R_x(-90) * R_y(180) so swords & tools point cleanly forward/upward from Yuki's grip!
 */
public class YukiHeldItemFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private final HeldItemRenderer heldItemRenderer;

    public YukiHeldItemFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context,
                                       HeldItemRenderer heldItemRenderer) {
        super(context);
        this.heldItemRenderer = heldItemRenderer;
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        ItemStack mainStack = entity.getMainHandStack();
        ItemStack offStack = entity.getOffHandStack();
        if (mainStack.isEmpty() && offStack.isEmpty()) return;

        YukiEntityModel model = this.getContextModel();
        YukiRigData rig = model.getRigData();
        if (!rig.valid) return;

        boolean mainRight = entity.getMainArm() == Arm.RIGHT;
        renderHandItem(entity, mainStack, mainRight ? Arm.RIGHT : Arm.LEFT, model, rig, matrices, vertexConsumers, light);
        renderHandItem(entity, offStack, mainRight ? Arm.LEFT : Arm.RIGHT, model, rig, matrices, vertexConsumers, light);
    }

    private void renderHandItem(YukiEntity entity, ItemStack stack, Arm arm,
                                YukiEntityModel model, YukiRigData rig,
                                MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light) {
        if (stack.isEmpty()) return;
        int handIdx = arm == Arm.LEFT ? rig.leftHandIdx : rig.rightHandIdx;
        if (handIdx < 0) return;

        boolean isLeft = (arm == Arm.LEFT);
        boolean isTool = stack.getItem() instanceof ToolItem;
        float itemScale = isTool ? 0.56F : 0.44F;

        matrices.push();
        model.transformToNode(matrices, handIdx);
        // Exact measured sculpted palm center in Three.js hand space
        matrices.translate(isLeft ? -0.005F : 0.005F, -0.044F, 0.006F);
        // Critical bridge: Three.js (+Y up, +Z fwd) -> vanilla BipedEntityModel (+Y down, -Z fwd)!
        matrices.scale(1.0F, -1.0F, -1.0F);
        // Standard vanilla HeldItemFeatureRenderer grip rotation: blade points cleanly forward & UP!
        matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(-90.0F));
        matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(180.0F));
        matrices.scale(itemScale, itemScale, itemScale);
        this.heldItemRenderer.renderItem(
                entity,
                stack,
                isLeft ? ModelTransformationMode.THIRD_PERSON_LEFT_HAND : ModelTransformationMode.THIRD_PERSON_RIGHT_HAND,
                isLeft,
                matrices,
                vertexConsumers,
                light
        );
        matrices.pop();
    }
}
