import vtracer
config=vtracer.Config(color_precision=7,filter_speckle=4,corner_threshold=52,splice_threshold=44,layer_difference=16,path_precision=2,length_threshold=5.0)
config.convert_file('/private/tmp/sg-duo-trace.png','../Création/Duo.svg')
