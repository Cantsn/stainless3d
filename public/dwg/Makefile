ZIG ?= zig
CC = $(ZIG) cc -target wasm32-wasi -Oz -g0 -D_GNU_SOURCE -Iinclude -Isrc -DHAVE_CONFIG_H -Wno-everything
SOURCES = encode encode2 in_dxf dwg common codepages bits logging decode decode2 decode_r11 decode_r2007 reedsolomon print free hash dynapi classes dwg_api objects geom dxfclasses
OBJECTS = $(addsuffix .o,$(SOURCES)) dxf2dwg.o
dxf2dwg.wasm: $(OBJECTS)
	$(CC) -Wl,-z,stack-size=4194304 -o $@ $(OBJECTS)
%.o: src/%.c src/config.h
	$(CC) -c $< -o $@
dxf2dwg.o: programs/dxf2dwg.c src/config.h
	$(CC) -c $< -o $@
