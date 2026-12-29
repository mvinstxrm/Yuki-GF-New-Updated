package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.util.Identifier;

public class YukiEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEXTURE = new Identifier(
            YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public YukiEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.getOrLoad(), 0), 0.38F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEXTURE;
    }
}
